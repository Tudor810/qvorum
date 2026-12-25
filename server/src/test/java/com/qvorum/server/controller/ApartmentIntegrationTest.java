package com.qvorum.server.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = "qvorum.upload-dir=target/test-uploads")
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
class ApartmentIntegrationTest {

    private static final String PASSWORD = "Current123";
    private static final LocalDate MONTH = LocalDate.of(2026, 1, 1);
    private static final String VALID = """
            {"staircaseId": %d, "number": "%s", "floor": 1, "area": 54.2, "share": 0.0234, "meters": [%s]}""";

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

    private final String serial = UUID.randomUUID().toString().substring(0, 8);
    private Long associationId;
    private Long otherAssociationId;
    private Long staircaseId;
    private String administrator;
    private String otherAdministrator;

    @BeforeEach
    void createTwoAssociations() throws Exception {
        User administratorUser = createUser(null, null, Role.ADMINISTRATOR);
        User otherAdministratorUser = createUser(null, null, Role.ADMINISTRATOR);
        associationId = createAssociation(administratorUser);
        otherAssociationId = createAssociation(otherAdministratorUser);
        staircaseId = createStaircase(associationId, "A");
        administrator = login(administratorUser);
        otherAdministrator = login(otherAdministratorUser);
    }

    @Test
    void addedApartmentIsReturnedAndListedWithItsMeters() throws Exception {
        add(" 12 ", meter(null, "COLD_WATER", " " + serial + "-1 "), meter(null, "GAS", serial + "-2"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.staircaseId").value(staircaseId))
                .andExpect(jsonPath("$.number").value("12"))
                .andExpect(jsonPath("$.floor").value(1))
                .andExpect(jsonPath("$.area").value(54.2))
                .andExpect(jsonPath("$.share").value(0.0234))
                .andExpect(jsonPath("$.occupants").value(0))
                .andExpect(jsonPath("$.meters[0].type").value("COLD_WATER"))
                .andExpect(jsonPath("$.meters[0].serialNumber").value(serial + "-1"))
                .andExpect(jsonPath("$.meters[0].lastReading").isEmpty())
                .andExpect(jsonPath("$.meters[1].type").value("GAS"))
                .andExpect(jsonPath("$.residentName").hasJsonPath())
                .andExpect(jsonPath("$.residentName").isEmpty());

        list().andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].number").value("12"))
                .andExpect(jsonPath("$[0].meters.length()").value(2));
    }

    @Test
    void listShowsTheLastReadingTheOccupantsAndTheResident() throws Exception {
        Long id = addAndGetId("1", meter(null, "COLD_WATER", serial + "-1"), meter(null, "GAS", serial + "-2"));
        Long meterId = meterId(serial + "-1");
        saveReading(meterId, MONTH, "10", null);
        saveReading(meterId, MONTH.plusMonths(1), "12.5", null);
        declareOccupants(id, 2);
        declareOccupants(id, 3);
        createUser(associationId, id, Role.RESIDENT);
        addAndGetId("2");

        list().andExpect(jsonPath("$[0].meters[0].lastReading.month").value("2026-02"))
                .andExpect(jsonPath("$[0].meters[0].lastReading.value").value(12.5))
                .andExpect(jsonPath("$[0].meters[1].lastReading").isEmpty())
                .andExpect(jsonPath("$[0].occupants").value(3))
                .andExpect(jsonPath("$[0].residentName").value("Test User"))
                .andExpect(jsonPath("$[1].meters.length()").value(0))
                .andExpect(jsonPath("$[1].occupants").value(0))
                .andExpect(jsonPath("$[1].residentName").isEmpty());
    }

    @Test
    void occupantsAreTheLastDeclarationSentThatAppliesThisMonth() throws Exception {
        LocalDate thisMonth = LocalDate.now(ZoneId.of("Europe/Bucharest")).withDayOfMonth(1);
        Long id = addAndGetId("1");
        declareOccupants(id, 5, thisMonth.plusMonths(1));
        list().andExpect(jsonPath("$[0].occupants").value(0));

        declareOccupants(id, 2, thisMonth);
        list().andExpect(jsonPath("$[0].occupants").value(2));

        declareOccupants(id, 4, thisMonth.minusMonths(1));
        declareOccupants(id, 6, thisMonth.plusMonths(2));
        list().andExpect(jsonPath("$[0].occupants").value(4));
    }

    @Test
    void listIsOrderedByStaircaseThenByNumber() throws Exception {
        Long staircaseB = createStaircase(associationId, "B");
        add(staircaseB, "1").andExpect(status().isCreated());
        for (String number : List.of("10", "2", "12A", "12")) {
            add(number).andExpect(status().isCreated());
        }

        list().andExpect(jsonPath("$[*].number", contains("2", "10", "12", "12A", "1")));
    }

    @Test
    void listIsEmptyForANewAssociation() throws Exception {
        list().andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void usedNumberGets409AlsoInAnotherCase() throws Exception {
        addAndGetId("12a");
        Long second = addAndGetId("13");

        add("12A").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Apartment 12A already exists."));
        edit(second, "12a").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Apartment 12a already exists."));
        edit(second, "13").andExpect(status().isOk());
    }

    @Test
    void sameNumberIsAllowedInAnotherAssociation() throws Exception {
        addAndGetId("1");
        Long otherStaircase = createStaircase(otherAssociationId, "A");

        send(post("/apartments"), otherAdministrator, otherAssociationId, VALID.formatted(otherStaircase, "1", ""))
                .andExpect(status().isCreated());
    }

    @Test
    void usedSerialNumberGets409AndNothingIsSaved() throws Exception {
        addAndGetId("1", meter(null, "GAS", serial));

        add("2", meter(null, "GAS", serial.toUpperCase()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Meter " + serial.toUpperCase() + " already exists."));
        add("3", meter(null, "GAS", serial + "-x"), meter(null, "COLD_WATER", serial + "-x"))
                .andExpect(status().isConflict());
        list().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void editChangesTheApartmentAndItsMeters() throws Exception {
        Long id = addAndGetId("1", meter(null, "COLD_WATER", serial + "-1"), meter(null, "GAS", serial + "-2"));
        Long keptId = meterId(serial + "-1");
        Long staircaseB = createStaircase(associationId, "B");
        String body = """
                {"staircaseId": %d, "number": "1B", "floor": -1, "area": 60, "share": 1, "meters": [%s, %s]}"""
                .formatted(staircaseB, meter(keptId, "HOT_WATER", serial + "-3"), meter(null, "GAS", serial + "-4"));

        send(put("/apartments/" + id), administrator, associationId, body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.staircaseId").value(staircaseB))
                .andExpect(jsonPath("$.number").value("1B"))
                .andExpect(jsonPath("$.floor").value(-1))
                .andExpect(jsonPath("$.area").value(60))
                .andExpect(jsonPath("$.share").value(1))
                .andExpect(jsonPath("$.meters.length()").value(2))
                .andExpect(jsonPath("$.meters[0].id").value(keptId))
                .andExpect(jsonPath("$.meters[0].type").value("HOT_WATER"))
                .andExpect(jsonPath("$.meters[0].serialNumber").value(serial + "-3"))
                .andExpect(jsonPath("$.meters[1].serialNumber").value(serial + "-4"));

        assertThat(countMeters(serial + "-2")).isZero();
    }

    @Test
    void removedMeterDisappearsButKeepsItsReadings() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial));
        Long removedId = meterId(serial);
        saveReading(removedId, MONTH, "10", null);
        String resident = login(createUser(associationId, id, Role.RESIDENT));

        edit(id, "1", meter(null, "GAS", serial + "-new"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meters[*].serialNumber", contains(serial + "-new")));

        list().andExpect(jsonPath("$[0].meters.length()").value(1));
        send(get("/apartments/" + id + "/meters"), resident, null, null)
                .andExpect(jsonPath("$[*].serialNumber", contains(serial + "-new")));
        send(get("/meters/" + removedId + "/readings"), administrator, associationId, null)
                .andExpect(jsonPath("$.length()").value(1));
        submitReading(removedId, resident).andExpect(status().isNotFound());
        submitReading(meterId(serial + "-new"), resident).andExpect(status().isCreated());
    }

    @Test
    void removedMeterIsRestoredWithItsReadingsInTheSameApartmentOnly() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial));
        Long meterId = meterId(serial);
        saveReading(meterId, MONTH, "10", null);
        edit(id, "1").andExpect(status().isOk());

        add("2", meter(null, "GAS", serial)).andExpect(status().isConflict());
        edit(id, "1", meter(null, "COLD_WATER", serial)).andExpect(status().isConflict());
        edit(id, "1", meter(null, "GAS", serial))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meters[0].id").value(meterId))
                .andExpect(jsonPath("$.meters[0].lastReading.value").value(10));
    }

    @Test
    void typeOfAMeterWithReadingsCannotChangeButItsSerialNumberCan() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial));
        Long meterId = meterId(serial);
        saveReading(meterId, MONTH, "10", null);

        edit(id, "1", meter(meterId, "COLD_WATER", serial))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The type of a meter with readings cannot be changed."));
        edit(id, "1", meter(meterId, "GAS", serial + "-fixed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meters[0].lastReading.value").value(10));
    }

    @Test
    void editingAMeterToAUsedSerialNumberGets409() throws Exception {
        addAndGetId("1", meter(null, "GAS", serial + "-1"));
        Long id = addAndGetId("2", meter(null, "GAS", serial + "-2"));

        edit(id, "2", meter(meterId(serial + "-2"), "GAS", serial + "-1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Meter " + serial + "-1 already exists."));
    }

    @Test
    void meterOfAnotherApartmentOrSentTwiceGets400() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial + "-1"));
        addAndGetId("2", meter(null, "GAS", serial + "-2"));
        String own = meter(meterId(serial + "-1"), "GAS", serial + "-1");

        edit(id, "1", own, meter(meterId(serial + "-2"), "GAS", serial + "-2"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This meter does not belong to the apartment."));
        edit(id, "1", own, own).andExpect(status().isBadRequest());
        add("3", own).andExpect(status().isBadRequest());
        list().andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].meters.length()").value(1));
    }

    @Test
    void staircaseOfAnotherAssociationGets400() throws Exception {
        Long id = addAndGetId("1");
        Long foreign = createStaircase(otherAssociationId, "A");
        String body = VALID.formatted(foreign, "2", "");

        send(post("/apartments"), administrator, associationId, body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a staircase of this association."));
        send(put("/apartments/" + id), administrator, associationId, body).andExpect(status().isBadRequest());
    }

    @Test
    void missingFieldsGet400() throws Exception {
        send(post("/apartments"), administrator, associationId, "{\"number\": \" \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid data."))
                .andExpect(jsonPath("$.fields.staircaseId").value("Choose a staircase."))
                .andExpect(jsonPath("$.fields.number").value("Enter the apartment number."))
                .andExpect(jsonPath("$.fields.floor").value("Enter the floor."))
                .andExpect(jsonPath("$.fields.area").value("Enter the area."))
                .andExpect(jsonPath("$.fields.share").value("Enter the share."))
                .andExpect(jsonPath("$.fields.meters").value("Send the list of meters."));

        add("1", "{\"serialNumber\": \"\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['meters[0].type']").value("Choose a type."))
                .andExpect(jsonPath("$.fields['meters[0].serialNumber']").value("Enter the serial number."));
        add("1", "null").andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({
        "number, '\"12345678901\"', Use at most 10 characters.",
        "area, 0, The area must be greater than 0.",
        "area, 100000, Use at most 5 digits and 2 decimals.",
        "area, 50.125, Use at most 5 digits and 2 decimals.",
        "share, -0.1, The share must be between 0 and 1.",
        "share, 1.1, The share must be between 0 and 1.",
        "share, 0.12345, Use at most 4 decimals."
    })
    void invalidValueGets400(String field, String value, String message) throws Exception {
        String body = VALID.formatted(staircaseId, "1", "")
                .replaceAll("\"" + field + "\": (\"[^\"]*\"|[^,]+)", "\"" + field + "\": " + value);

        send(post("/apartments"), administrator, associationId, body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields." + field).value(message));
    }

    @Test
    void deletedApartmentDisappearsWithItsReadingsIssuesAndPhotos() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial + "-1"), meter(null, "GAS", serial + "-2"));
        Long removedMeter = meterId(serial + "-2");
        String readingPhoto = createPhoto("meter-readings");
        String issuePhoto = createPhoto("issue-reports");
        saveReading(removedMeter, MONTH, "10", readingPhoto);
        edit(id, "1", meter(meterId(serial + "-1"), "GAS", serial + "-1")).andExpect(status().isOk());
        declareOccupants(id, 2);
        jdbc.update("INSERT INTO issue_reports (association_id, apartment_id, category, description, photo_path) "
                + "VALUES (?, ?, 'OTHER', 'Test', ?)", associationId, id, issuePhoto);

        remove(id).andExpect(status().isNoContent());

        list().andExpect(jsonPath("$.length()").value(0));
        assertThat(countMeters(serial + "-2")).isZero();
        assertThat(uploaded(readingPhoto)).doesNotExist();
        assertThat(uploaded(issuePhoto)).doesNotExist();
        remove(id).andExpect(status().isNotFound());
    }

    @Test
    void apartmentWithAnAccountIsNotDeleted() throws Exception {
        Long id = addAndGetId("1");
        createUser(associationId, id, Role.RESIDENT);

        remove(id).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The apartment has payments, bills or an account."));
        list().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void apartmentThatVotedIsNotDeleted() throws Exception {
        Long id = addAndGetId("1");
        Long voteId = jdbc.queryForObject("INSERT INTO votes (association_id, title, deadline, validation_threshold, "
                + "status) VALUES (?, 'Test', NOW(), 50, 'APPROVED') RETURNING id", Long.class, associationId);
        Long optionId = jdbc.queryForObject(
                "INSERT INTO vote_options (vote_id, text) VALUES (?, 'Yes') RETURNING id", Long.class, voteId);
        jdbc.update("INSERT INTO ballots (vote_id, option_id, apartment_id) VALUES (?, ?, ?)", voteId, optionId, id);

        remove(id).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("The apartment has votes."));
        list().andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void apartmentWithABillIsNotDeletedAndKeepsItsPhotos() throws Exception {
        Long id = addAndGetId("1", meter(null, "GAS", serial));
        String photo = createPhoto("meter-readings");
        saveReading(meterId(serial), MONTH, "10", photo);
        Long billId = jdbc.queryForObject("INSERT INTO maintenance_bills (association_id, month, status, due_date) "
                + "VALUES (?, ?, 'DRAFT', ?) RETURNING id", Long.class, associationId, MONTH, MONTH.plusDays(20));
        jdbc.update("INSERT INTO bill_items (bill_id, apartment_id, total, status) VALUES (?, ?, 100, 'UNPAID')",
                billId, id);

        remove(id).andExpect(status().isConflict());
        assertThat(uploaded(photo)).exists();
    }

    @Test
    void anotherAssociationsApartmentsCannotBeReached() throws Exception {
        Long id = addAndGetId("1");
        String body = VALID.formatted(createStaircase(otherAssociationId, "A"), "9", "");

        send(put("/apartments/" + id), otherAdministrator, otherAssociationId, body)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Apartment not found."));
        send(delete("/apartments/" + id), otherAdministrator, otherAssociationId, null)
                .andExpect(status().isNotFound());
        send(get("/apartments"), otherAdministrator, otherAssociationId, null)
                .andExpect(jsonPath("$.length()").value(0));
        send(get("/apartments"), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(delete("/apartments/" + id), otherAdministrator, associationId, null).andExpect(status().isForbidden());
        send(get("/apartments"), administrator, null, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select an association."));
    }

    @Test
    void presidentOnlyReadsAndResidentHasNoAccess() throws Exception {
        Long id = addAndGetId("1");
        String body = VALID.formatted(staircaseId, "2", "");
        String president = login(createUser(associationId, null, Role.PRESIDENT));
        String resident = login(createUser(associationId, id, Role.RESIDENT));

        send(get("/apartments"), president, null, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        send(get("/apartments"), resident, null, null).andExpect(status().isForbidden());
        for (String token : List.of(president, resident)) {
            send(post("/apartments"), token, null, body).andExpect(status().isForbidden());
            send(put("/apartments/" + id), token, null, body).andExpect(status().isForbidden());
            send(delete("/apartments/" + id), token, null, null).andExpect(status().isForbidden());
        }
    }

    @Test
    void endpointsNeedALogin() throws Exception {
        mvc.perform(get("/apartments")).andExpect(status().isUnauthorized());
        mvc.perform(post("/apartments")).andExpect(status().isUnauthorized());
        mvc.perform(put("/apartments/1")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/apartments/1")).andExpect(status().isUnauthorized());
    }

    @Test
    void sameApartmentSentTwiceAtOnceIsSavedOnce() throws Exception {
        int requests = 4;
        List<Future<Integer>> answers = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(requests)) {
            for (int i = 0; i < requests; i++) {
                answers.add(threads.submit(() ->
                        add("1", meter(null, "GAS", serial)).andReturn().getResponse().getStatus()));
            }
        }

        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> answer : answers) {
            statuses.add(answer.get());
        }
        assertThat(statuses).containsExactlyInAnyOrder(201, 409, 409, 409);
        list().andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].meters[0].serialNumber", startsWith(serial)));
    }

    private static String meter(Long id, String type, String serialNumber) {
        return "{\"id\": %d, \"type\": \"%s\", \"serialNumber\": \"%s\"}".formatted(id, type, serialNumber);
    }

    private ResultActions list() throws Exception {
        return send(get("/apartments"), administrator, associationId, null);
    }

    private ResultActions add(String number, String... meters) throws Exception {
        return add(staircaseId, number, meters);
    }

    private ResultActions add(Long staircase, String number, String... meters) throws Exception {
        return send(post("/apartments"), administrator, associationId,
                VALID.formatted(staircase, number, String.join(",", meters)));
    }

    private Long addAndGetId(String number, String... meters) throws Exception {
        String body = add(number, meters).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions edit(Long id, String number, String... meters) throws Exception {
        return send(put("/apartments/" + id), administrator, associationId,
                VALID.formatted(staircaseId, number, String.join(",", meters)));
    }

    private ResultActions remove(Long id) throws Exception {
        return send(delete("/apartments/" + id), administrator, associationId, null);
    }

    private ResultActions send(
            MockHttpServletRequestBuilder request, String token, Long selectedAssociation, String body)
            throws Exception {
        request.header("Authorization", "Bearer " + token);
        if (selectedAssociation != null) {
            request.header("X-Association-Id", selectedAssociation);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request);
    }

    private ResultActions submitReading(Long meterId, String token) throws Exception {
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1};
        return mvc.perform(multipart("/meters/" + meterId + "/readings")
                .file(new MockMultipartFile("photo", "meter.jpg", "image/jpeg", jpeg))
                .param("value", "20")
                .header("Authorization", "Bearer " + token));
    }

    private Long meterId(String serialNumber) {
        return jdbc.queryForObject("SELECT id FROM meters WHERE serial_number = ?", Long.class, serialNumber);
    }

    private int countMeters(String serialNumber) {
        return jdbc.queryForObject(
                "SELECT COUNT(*) FROM meters WHERE serial_number = ?", Integer.class, serialNumber);
    }

    private void saveReading(Long meterId, LocalDate month, String value, String photoPath) {
        jdbc.update("INSERT INTO meter_readings (meter_id, month, value, consumption, photo_path) "
                + "VALUES (?, ?, ?, 0, ?)", meterId, month, new BigDecimal(value), photoPath);
    }

    private void declareOccupants(Long apartmentId, int occupants) {
        declareOccupants(apartmentId, occupants, MONTH);
    }

    private void declareOccupants(Long apartmentId, int occupants, LocalDate validFrom) {
        jdbc.update("INSERT INTO occupancy_declarations (apartment_id, occupants, valid_from) VALUES (?, ?, ?)",
                apartmentId, occupants, validFrom);
    }

    private static Path uploaded(String photoPath) {
        return Path.of("target/test-uploads", photoPath);
    }

    private static String createPhoto(String folder) throws Exception {
        String path = folder + "/" + UUID.randomUUID() + ".jpg";
        Files.createDirectories(uploaded(path).getParent());
        Files.write(uploaded(path), new byte[] {1});
        return path;
    }

    private Long createAssociation(User administratorUser) {
        String fiscalCode = "T" + UUID.randomUUID().toString().substring(0, 8);
        return associationRepository.save(new Association(administratorUser, "Test", "Test street", fiscalCode,
                "RO49AAAA1B31007593840000", 20, 1, 31, new BigDecimal("0.200"), 30, 500000)).getId();
    }

    private Long createStaircase(Long staircaseAssociationId, String name) {
        return jdbc.queryForObject("INSERT INTO staircases (association_id, name) VALUES (?, ?) RETURNING id",
                Long.class, staircaseAssociationId, name);
    }

    private User createUser(Long userAssociationId, Long apartmentId, Role role) {
        User user = new User("Test", "User", UUID.randomUUID() + "@qvorum.test", "", Set.of(role));
        user.changePassword(passwordEncoder.encode(PASSWORD));
        userRepository.save(user);
        jdbc.update("UPDATE users SET association_id = ?, apartment_id = ? WHERE id = ?",
                userAssociationId, apartmentId, user.getId());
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
