package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.qvorum.server.TestcontainersConfig;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

@SpringBootTest(properties = "qvorum.upload-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class MeterIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 2};

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository userRepository;

    @Autowired
    AssociationRepository associationRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Autowired
    JdbcTemplate jdbc;

    @Value("${jwt.secret}")
    String secret;

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Bucharest"));
    private final LocalDate thisMonth = today.withDayOfMonth(1);
    private Long associationId;
    private Long otherAssociationId;
    private Long apartmentId;
    private Long meterId;
    private String resident;
    private String neighbour;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        apartmentId = createApartment("1");
        meterId = createMeter(apartmentId, "COLD_WATER");
        resident = login(createUser(associationId, apartmentId, Role.RESIDENT));
        neighbour = login(createUser(associationId, createApartment("2"), Role.RESIDENT));
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void metersAreListedWithTheirLastReading() throws Exception {
        createMeter(apartmentId, "GAS");
        saveReading(thisMonth.minusMonths(2), "10.000");
        saveReading(thisMonth.minusMonths(1), "12.500");

        view("/apartments/" + apartmentId + "/meters", resident, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(meterId))
                .andExpect(jsonPath("$[0].type").value("COLD_WATER"))
                .andExpect(jsonPath("$[0].serialNumber").value("COLD_WATER-" + apartmentId))
                .andExpect(jsonPath("$[0].lastReading.value").value(12.5))
                .andExpect(jsonPath("$[1].lastReading").hasJsonPath())
                .andExpect(jsonPath("$[1].lastReading").isEmpty());
    }

    @Test
    void firstReadingIsAStartingPointWithNoConsumption() throws Exception {
        String body = submit(meterId, "215.12", JPEG)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.meterId").value(meterId))
                .andExpect(jsonPath("$.month").value(YearMonth.from(today).toString()))
                .andExpect(jsonPath("$.value").value(215.12))
                .andExpect(jsonPath("$.consumption").value(0))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(body, "$.submittedAt")).endsWith("Z");
    }

    @Test
    void consumptionIsTheDifferenceFromThePreviousReadingEvenAfterAMissedMonth() throws Exception {
        saveReading(thisMonth.minusMonths(3), "100.100");

        submit(meterId, "103.3", JPEG)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.consumption").value(3.2));

        history(resident, null)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].value").value(103.3))
                .andExpect(jsonPath("$[1].value").value(100.1));
    }

    @Test
    void secondReadingInTheSameMonthReplacesTheFirstAndItsPhoto() throws Exception {
        saveReading(thisMonth.minusMonths(1), "100.000");
        submit(meterId, "190", JPEG).andExpect(status().isCreated());
        Path firstPhoto = savedPhoto();

        submit(meterId, "109", PNG)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.consumption").value(9));

        history(resident, null).andExpect(jsonPath("$.length()").value(2));
        assertThat(firstPhoto).doesNotExist();
        assertThat(savedPhoto()).exists().hasBinaryContent(PNG);
    }

    @Test
    void readingLowerThanThePreviousOneGets400() throws Exception {
        saveReading(thisMonth.minusMonths(1), "100.000");

        submit(meterId, "99.999", JPEG)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The reading cannot be lower than the previous one."));
        submit(meterId, "100", JPEG)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.consumption").value(0));
    }

    @Test
    void closedPeriodGets409() throws Exception {
        int anotherDay = today.getDayOfMonth() == 1 ? 2 : today.getDayOfMonth() - 1;
        setPeriod(anotherDay, anotherDay);

        submit(meterId, "10", JPEG)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The reading period is closed."));

        setPeriod(today.getDayOfMonth(), today.getDayOfMonth());
        submit(meterId, "10", JPEG).andExpect(status().isCreated());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "-1", "abc", "1.2345", "1e5", "1234567890", "12,5"})
    void invalidValueGets400(String value) throws Exception {
        submit(meterId, value, JPEG)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.value")
                        .value("Enter a number, 0 or more, with at most 3 decimals."));
    }

    @Test
    void missingValueAndPhotoGet400() throws Exception {
        mvc.perform(multipart("/meters/" + meterId + "/readings").header("Authorization", "Bearer " + resident))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.value").value("Enter the reading."))
                .andExpect(jsonPath("$.fields.photo").value("Add a photo of the meter."));
    }

    @Test
    void fileThatIsNotAPhotoGets400AndNothingIsSaved() throws Exception {
        submit(meterId, "10", "<html>".getBytes(StandardCharsets.UTF_8))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only JPEG and PNG photos are accepted."));

        history(resident, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void photoOpensWithItsLinkAndWithoutALogin() throws Exception {
        String link = JsonPath.read(submit(meterId, "10", PNG).andReturn().getResponse().getContentAsString(),
                "$.photoUrl");

        openPhoto(link)
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(PNG));
    }

    @Test
    void changedOrExpiredPhotoLinksAreRefused() throws Exception {
        String link = JsonPath.read(submit(meterId, "10", JPEG).andReturn().getResponse().getContentAsString(),
                "$.photoUrl");
        String path = link.substring("/photos/".length(), link.indexOf('?'));
        long past = Instant.now().getEpochSecond() - 1;
        long future = Instant.now().getEpochSecond() + 999999;

        openPhoto("/photos/" + path + "?expires=" + past + "&signature=" + sign(path, past))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("This photo link is not valid."));
        openPhoto(link.replaceAll("expires=\\d+", "expires=" + future)).andExpect(status().isForbidden());
        openPhoto(link.replace(path, "meter-readings/" + UUID.randomUUID() + ".jpg"))
                .andExpect(status().isForbidden());
        openPhoto("/photos/" + path).andExpect(status().isBadRequest());
    }

    @Test
    void residentsReachOnlyTheirOwnMeters() throws Exception {
        view("/apartments/" + apartmentId + "/meters", neighbour, null).andExpect(status().isForbidden());
        history(neighbour, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Meter not found."));
        submitAs(neighbour, null, meterId, "10", JPEG).andExpect(status().isNotFound());
        submit(999999L, "10", JPEG).andExpect(status().isNotFound());

        history(resident, null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void administratorSeesOnlyMetersOfManagedAssociationsAndCannotSubmit() throws Exception {
        submit(meterId, "10", JPEG).andExpect(status().isCreated());

        view("/apartments/" + apartmentId + "/meters", administrator, associationId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].lastReading.value").value(10));
        history(administrator, associationId).andExpect(jsonPath("$.length()").value(1));
        history(administrator, null).andExpect(status().isBadRequest());
        history(otherAdministrator, otherAssociationId).andExpect(status().isNotFound());
        history(otherAdministrator, associationId).andExpect(status().isForbidden());
        submitAs(administrator, associationId, meterId, "11", JPEG).andExpect(status().isForbidden());
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/apartments/" + apartmentId + "/meters")).andExpect(status().isUnauthorized());
        mvc.perform(get("/meters/" + meterId + "/readings")).andExpect(status().isUnauthorized());
        mvc.perform(multipart("/meters/" + meterId + "/readings")).andExpect(status().isUnauthorized());
    }

    private ResultActions submit(Long id, String value, byte[] photo) throws Exception {
        return submitAs(resident, null, id, value, photo);
    }

    private ResultActions submitAs(String token, Long selectedAssociation, Long id, String value, byte[] photo)
            throws Exception {
        MockMultipartHttpServletRequestBuilder request = multipart("/meters/" + id + "/readings");
        request.file(new MockMultipartFile("photo", "meter.jpg", "image/jpeg", photo));
        request.param("value", value);
        request.header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        return mvc.perform(request);
    }

    private ResultActions history(String token, Long selectedAssociation) throws Exception {
        return view("/meters/" + meterId + "/readings", token, selectedAssociation);
    }

    private ResultActions view(String path, String token, Long selectedAssociation) throws Exception {
        var request = get(path).header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        return mvc.perform(request);
    }

    private ResultActions openPhoto(String link) throws Exception {
        return mvc.perform(get(URI.create(link)));
    }

    private String sign(String path, long expires) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(
                mac.doFinal(("photo:" + path + ":" + expires).getBytes(StandardCharsets.UTF_8)));
    }

    private Path savedPhoto() {
        String path = jdbc.queryForObject("SELECT photo_path FROM meter_readings WHERE meter_id = ? AND month = ?",
                String.class, meterId, thisMonth);
        Path photo = Path.of("target/test-uploads", path);
        assertThat(Files.exists(photo)).isTrue();
        return photo;
    }

    private void saveReading(LocalDate month, String value) {
        jdbc.update("INSERT INTO meter_readings (meter_id, month, value, consumption) VALUES (?, ?, ?, 0)",
                meterId, month, new BigDecimal(value));
    }

    private void setPeriod(int startDay, int endDay) {
        jdbc.update("UPDATE associations SET reading_start_day = ?, reading_end_day = ? WHERE id = ?",
                startDay, endDay, associationId);
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createApartment(String number) {
        Long staircaseId = jdbc.queryForObject(
                "INSERT INTO staircases (association_id, name) VALUES (?, ?) RETURNING id",
                Long.class, associationId, "S" + number);
        return jdbc.queryForObject("INSERT INTO apartments (association_id, staircase_id, number, floor, area, share) "
                + "VALUES (?, ?, ?, 0, 50, 0.5) RETURNING id", Long.class, associationId, staircaseId, number);
    }

    private Long createMeter(Long meterApartmentId, String type) {
        return jdbc.queryForObject(
                "INSERT INTO meters (apartment_id, type, serial_number) VALUES (?, ?, ?) RETURNING id",
                Long.class, meterApartmentId, type, type + "-" + meterApartmentId);
    }

    private User createUser(Long userAssociationId, Long userApartmentId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociationId, userApartmentId, user.getId());
        return user;
    }

    private String login(User user) throws Exception {
        String body = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + user.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
