package com.qvorum.server.console;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ServerState;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class AdminConsoleTest {

    @Test
    void consoleContinuesAfterACommandFails(CapturedOutput output) {
        ClientRegistry clientRegistry = mock(ClientRegistry.class);
        ServerState serverState = mock(ServerState.class);
        when(clientRegistry.list()).thenThrow(new IllegalStateException("test failure"));
        AdminConsole console = new AdminConsole(clientRegistry, serverState, null, null, true);
        InputStream keyboard = System.in;
        System.setIn(new ByteArrayInputStream("clients\nstop\n".getBytes()));
        try {
            console.openConsole();
            verify(serverState, timeout(5000)).stop();
        } finally {
            System.setIn(keyboard);
        }

        assertThat(output).contains("The command failed. See the server log.");
    }
}
