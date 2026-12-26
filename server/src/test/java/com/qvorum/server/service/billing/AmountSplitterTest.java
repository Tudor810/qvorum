package com.qvorum.server.service.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class AmountSplitterTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "30000 | 5 3 2                         | 15000 9000 6000",
        "6000  | 2 3 1                         | 2000 3000 1000",
        "10000 | 0.4 0.4 0.2                   | 4000 4000 2000",
        "10000 | 1 1 1                         | 3334 3333 3333",
        "20000 | 1 1 1                         | 6667 6667 6666",
        "100   | 1 1 4                         | 17 17 66",
        "1000  | 0 5.5 0 4.5                   | 0 550 0 450",
        "1     | 1 3 2                         | 0 1 0",
        "5     | 0.0001 0.0001                 | 3 2",
        "10000 | 0.2600 0.2600 0.2400 0.2300   | 2627 2626 2424 2323",
        "777   | 12.345                        | 777"
    })
    void partsFollowTheWeightsAndAddUpToTheAmount(long amount, String weights, String parts) {
        assertThat(AmountSplitter.split(amount, numbers(weights)))
                .containsExactlyElementsOf(Arrays.stream(parts.split(" ")).map(Long::valueOf).toList());
    }

    @Test
    void anyAmountIsSplitExactlyAndEachPartIsAtMostOneBanAway() {
        Random random = new Random(16);
        for (int round = 0; round < 2000; round++) {
            long amount = 1 + random.nextInt(10_000_000);
            List<BigDecimal> weights = new ArrayList<>(List.of(BigDecimal.ONE));
            for (int i = random.nextInt(60); i > 0; i--) {
                weights.add(BigDecimal.valueOf(random.nextInt(100_000), 3));
            }
            BigDecimal total = weights.stream().reduce(BigDecimal.ZERO, BigDecimal::add);

            List<Long> parts = AmountSplitter.split(amount, weights);

            assertThat(parts.stream().mapToLong(Long::longValue).sum()).isEqualTo(amount);
            for (int i = 0; i < parts.size(); i++) {
                BigDecimal exact = weights.get(i).multiply(BigDecimal.valueOf(amount));
                BigDecimal difference = exact.subtract(total.multiply(BigDecimal.valueOf(parts.get(i)))).abs();
                assertThat(difference).isLessThan(total);
            }
        }
    }

    @Test
    void nothingCanBeSplitWhenAllWeightsAreZero() {
        assertThat(AmountSplitter.canSplit(numbers("0 0.000"))).isFalse();
        assertThat(AmountSplitter.canSplit(List.of())).isFalse();
        assertThat(AmountSplitter.canSplit(numbers("0 0.001"))).isTrue();
        assertThatThrownBy(() -> AmountSplitter.split(100, numbers("0 0")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static List<BigDecimal> numbers(String text) {
        return Arrays.stream(text.trim().split(" ")).map(BigDecimal::new).toList();
    }
}
