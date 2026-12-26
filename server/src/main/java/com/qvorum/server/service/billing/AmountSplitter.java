package com.qvorum.server.service.billing;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

public final class AmountSplitter {

    private AmountSplitter() {
    }

    public static boolean canSplit(List<BigDecimal> weights) {
        return sum(weights).signum() > 0;
    }

    public static List<Long> split(long amount, List<BigDecimal> weights) {
        if (!canSplit(weights)) {
            throw new IllegalArgumentException("The weights must add up to more than 0");
        }
        BigDecimal total = sum(weights);
        List<Long> parts = new ArrayList<>();
        List<BigDecimal> remainders = new ArrayList<>();
        for (BigDecimal weight : weights) {
            BigDecimal[] division = weight.multiply(BigDecimal.valueOf(amount)).divideAndRemainder(total);
            BigInteger wholePart = division[0].toBigIntegerExact();
            parts.add(wholePart.longValueExact());
            remainders.add(division[1]);
        }
        giveRemainingBani(amount, parts, remainders);
        return parts;
    }

    private static void giveRemainingBani(long amount, List<Long> parts, List<BigDecimal> remainders) {
        long remaining = amount - parts.stream().mapToLong(Long::longValue).sum();
        IntStream.range(0, parts.size())
                .boxed()
                .sorted(Comparator.comparing((Integer index) -> remainders.get(index)).reversed())
                .limit(remaining)
                .forEach(index -> parts.set(index, parts.get(index) + 1));
    }

    private static BigDecimal sum(List<BigDecimal> weights) {
        return weights.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
