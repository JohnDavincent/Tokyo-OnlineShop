package com.tokyo.onlineshop.paymentservices.service;

import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.paymentservices.config.PaymentProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentProofStorageService {

    private static final int MAX_SIZE_BYTES = 2_097_152;
    private static final String SIZE_MESSAGE = "Transfer proof photo exceeds maximum allowed size (2MB)";
    private static final HexFormat HEX = HexFormat.of();

    private final PaymentProperties properties;

    public StoredProof store(UUID paymentId, MultipartFile file, String previousFilename) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Transfer proof photo is required");
        }

        int maxSize = (int) Math.min(MAX_SIZE_BYTES, properties.getProofMaxSizeBytes());
        if (file.getSize() > maxSize) {
            throw new BadRequestException(SIZE_MESSAGE);
        }

        String declaredType = file.getContentType() == null
                ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        ImageFormat format = switch (declaredType) {
            case "image/jpeg", "image/jpg" -> ImageFormat.JPEG;
            case "image/png" -> ImageFormat.PNG;
            case "image/webp" -> ImageFormat.WEBP;
            default -> throw new BadRequestException("Transfer proof must be a JPEG, PNG, or WebP image");
        };

        byte[] bytes;
        try (InputStream input = file.getInputStream()) {
            bytes = input.readNBytes(maxSize + 1);
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not read transfer proof upload", ex);
        }
        if (bytes.length > maxSize) {
            throw new BadRequestException(SIZE_MESSAGE);
        }
        if (!format.matches(bytes)) {
            throw new BadRequestException("Transfer proof photo does not match its content type");
        }

        String filename = "proof-" + paymentId + "-"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + "." + format.extension;
        try {
            Path target = resolve(filename);
            Files.createDirectories(target.getParent());
            Files.createFile(target);
            try {
                Files.write(target, bytes);
            } catch (IOException ex) {
                deleteQuietly(filename);
                throw ex;
            }
            cleanUpAfterTransaction(filename, previousFilename);
            return new StoredProof(filename, format.contentType, bytes.length);
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not store transfer proof photo", ex);
        }
    }

    public Resource load(String filename) {
        if (filename == null) {
            throw new NotFoundException("Transfer proof photo not found");
        }
        Path path = resolve(filename);
        if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
            throw new NotFoundException("Transfer proof photo not found");
        }
        try {
            // Read under the payment lock so replacing a proof cannot interrupt a download.
            return new ByteArrayResource(Files.readAllBytes(path));
        } catch (IOException ex) {
            throw new UncheckedIOException("Could not read transfer proof photo", ex);
        }
    }

    private Path resolve(String filename) {
        Path directory = Path.of(properties.getProofUploadDir()).toAbsolutePath().normalize();
        Path target = directory.resolve(filename).normalize();
        if (!directory.equals(target.getParent()) || !filename.equals(target.getFileName().toString())) {
            throw new IllegalArgumentException("Invalid transfer proof filename");
        }
        return target;
    }

    private void cleanUpAfterTransaction(String filename, String previousFilename) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            deleteQuietly(previousFilename);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_COMMITTED) {
                    deleteQuietly(previousFilename);
                } else if (status == STATUS_ROLLED_BACK) {
                    deleteQuietly(filename);
                }
            }
        });
    }

    private void deleteQuietly(String filename) {
        if (filename == null) {
            return;
        }
        try {
            Files.deleteIfExists(resolve(filename));
        } catch (IOException ex) {
            log.warn("Could not clean up transfer proof {}", filename, ex);
        }
    }

    record StoredProof(String filename, String contentType, long size) {
    }

    private enum ImageFormat {
        JPEG("jpg", "image/jpeg", "ffd8ff"),
        PNG("png", "image/png", "89504e470d0a1a0a"),
        WEBP("webp", "image/webp", "52494646");

        private final String extension;
        private final String contentType;
        private final byte[] signature;

        ImageFormat(String extension, String contentType, String signature) {
            this.extension = extension;
            this.contentType = contentType;
            this.signature = HEX.parseHex(signature);
        }

        boolean matches(byte[] bytes) {
            if (bytes.length < signature.length
                    || !Arrays.equals(signature, 0, signature.length, bytes, 0, signature.length)) {
                return false;
            }
            return this != WEBP || (bytes.length >= 12 && HEX.formatHex(bytes, 8, 12).equals("57454250"));
        }
    }
}
