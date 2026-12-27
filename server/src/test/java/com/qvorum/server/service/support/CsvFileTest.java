package com.qvorum.server.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CsvFileTest {

    @Test
    void rowsUseSemicolonsAndStartWithTheByteOrderMark() {
        CsvFile file = new CsvFile("list.csv", "Name", "Amount");
        file.addRow("Ștefan Țurcanu", "1,00");
        file.addRow(null, "");

        assertThat(file.getName()).isEqualTo("list.csv");
        assertThat(file.getContent()).isEqualTo("\uFEFFName;Amount\r\nȘtefan Țurcanu;1,00\r\n;\r\n");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
        "a;b            | \"a;b\"",
        "say \"hi\"   | \"say \"\"hi\"\"\"",
        "=1+1           | '=1+1",
        "+40 722        | '+40 722",
        "-5             | '-5",
        "@SUM(A1)       | '@SUM(A1)",
        "=A1;B1         | \"'=A1;B1\"",
        "O'Neil         | O'Neil",
        "12A            | 12A"
    })
    void specialTextIsEscaped(String text, String cell) {
        CsvFile file = new CsvFile("x", "H");
        file.addRow(text);

        assertThat(file.getContent()).isEqualTo("\uFEFFH\r\n" + cell + "\r\n");
    }

    @Test
    void lineBreaksStayInsideTheCell() {
        CsvFile file = new CsvFile("x", "H");
        file.addRow("two\nlines");

        assertThat(file.getContent()).isEqualTo("\uFEFFH\r\n\"two\nlines\"\r\n");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"0 | 0,00", "5 | 0,05", "21000 | 210,00", "123456789 | 1234567,89"})
    void amountsHaveACommaAndTwoDecimals(long bani, String lei) {
        assertThat(CsvFile.lei(bani)).isEqualTo(lei);
    }
}
