package com.qvorum.server.service.support;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class PhotoLinks {

    private static final String ALGORITHM = "HmacSHA256";
    private static final Duration VALIDITY = Duration.ofHours(1);

    private final SecretKeySpec key;

    public PhotoLinks(@Value("${jwt.secret}") String secret) {
        this.key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM);
    }

    public String create(String photoPath) {
        if (photoPath == null) {
            return null;
        }
        long expires = Instant.now().plus(VALIDITY).getEpochSecond();
        return "/photos/" + photoPath + "?expires=" + expires + "&signature=" + sign(photoPath, expires);
    }

    public boolean isValid(String photoPath, long expires, String signature) {
        boolean signedByUs = MessageDigest.isEqual(
                sign(photoPath, expires).getBytes(StandardCharsets.UTF_8),
                signature.getBytes(StandardCharsets.UTF_8));
        return signedByUs && Instant.now().getEpochSecond() < expires;
    }

    private String sign(String photoPath, long expires) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            String content = "photo:" + photoPath + ":" + expires;
            return HexFormat.of().formatHex(mac.doFinal(content.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not sign the photo link", e);
        }
    }
}
