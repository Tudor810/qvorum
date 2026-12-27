package com.qvorum.server.dto.building;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.math.BigInteger;
import java.util.stream.Collectors;

@Target(ElementType.FIELD)
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = RomanianIban.Validator.class)
public @interface RomanianIban {

    String message() default "Enter a valid Romanian IBAN.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<RomanianIban, String> {

        private static final String FORMAT = "RO\\d{2}[A-Z]{4}[A-Z0-9]{16}";
        private static final BigInteger CHECK_DIVISOR = BigInteger.valueOf(97);

        @Override
        public boolean isValid(String iban, ConstraintValidatorContext context) {
            return iban == null || iban.matches(FORMAT) && hasCorrectCheckDigits(iban);
        }

        private static boolean hasCorrectCheckDigits(String iban) {
            String rearranged = iban.substring(4) + iban.substring(0, 4);
            String digits = rearranged.chars()
                    .mapToObj(character -> String.valueOf(Character.getNumericValue(character)))
                    .collect(Collectors.joining());
            return new BigInteger(digits).mod(CHECK_DIVISOR).equals(BigInteger.ONE);
        }
    }
}
