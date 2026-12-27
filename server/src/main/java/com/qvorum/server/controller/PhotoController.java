package com.qvorum.server.controller;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.service.support.FileStorageService;
import com.qvorum.server.service.support.PhotoLinks;
import java.time.Duration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PhotoController {

    private final PhotoLinks photoLinks;
    private final FileStorageService fileStorage;

    public PhotoController(PhotoLinks photoLinks, FileStorageService fileStorage) {
        this.photoLinks = photoLinks;
        this.fileStorage = fileStorage;
    }

    @GetMapping("/photos/{folder}/{fileName}")
    public ResponseEntity<Resource> show(
            @PathVariable String folder,
            @PathVariable String fileName,
            @RequestParam long expires,
            @RequestParam String signature) {
        String photoPath = folder + "/" + fileName;
        if (!photoLinks.isValid(photoPath, expires, signature)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This photo link is not valid.");
        }
        Resource photo = new FileSystemResource(fileStorage.load(photoPath));
        return ResponseEntity.ok()
                .contentType(MediaTypeFactory.getMediaType(photo).orElse(MediaType.APPLICATION_OCTET_STREAM))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .body(photo);
    }
}
