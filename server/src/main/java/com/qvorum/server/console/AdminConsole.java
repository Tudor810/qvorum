package com.qvorum.server.console;

import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ServerState;
import java.time.Duration;
import java.util.Scanner;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class AdminConsole {

    private final ClientRegistry clientRegistry;
    private final ServerState serverState;
    private final ApplicationContext context;
    private final boolean enabled;

    public AdminConsole(
            ClientRegistry clientRegistry,
            ServerState serverState,
            ApplicationContext context,
            @Value("${qvorum.console.enabled}") boolean enabled) {
        this.clientRegistry = clientRegistry;
        this.serverState = serverState;
        this.context = context;
        this.enabled = enabled;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void openConsole() {
        if (!enabled) {
            return;
        }
        Thread thread = new Thread(this::readCommands, "admin-console");
        thread.setDaemon(true);
        thread.start();
    }

    private void readCommands() {
        Scanner scanner = new Scanner(System.in);
        System.out.println("Qvorum server console. Type 'help' for commands.");
        while (scanner.hasNextLine()) {
            execute(scanner.nextLine());
        }
    }

    void execute(String line) {
        String[] words = line.trim().split("\\s+");
        switch (words[0]) {
            case "help" -> System.out.println(
                    "status | stop | start | clients | disconnect <client id> | exit");
            case "status" -> printStatus();
            case "stop" -> stopServer();
            case "start" -> startServer();
            case "clients" -> printClients();
            case "disconnect" -> disconnect(words);
            case "exit" -> System.exit(SpringApplication.exit(context));
            case "" -> { }
            default -> System.out.println("Unknown command. Type 'help'.");
        }
    }

    private void printStatus() {
        System.out.println("State: " + (serverState.isRunning() ? "RUNNING" : "STOPPED"));
        System.out.println("Uptime: " + format(serverState.getUptime()));
        System.out.println("Connected clients: " + clientRegistry.list().size());
        System.out.println("Requests served: " + serverState.getRequestsServed());
    }

    private void stopServer() {
        System.out.println(serverState.stop()
                ? "The server is stopped. Clients get \"The server is temporarily stopped.\""
                : "The server is already stopped.");
    }

    private void startServer() {
        System.out.println(serverState.start()
                ? "The server is running."
                : "The server is already running.");
    }

    static String format(Duration uptime) {
        if (uptime.toMinutes() == 0) {
            return uptime.toSeconds() + " s";
        }
        if (uptime.toHours() == 0) {
            return uptime.toMinutes() + " min";
        }
        return uptime.toHours() + " h " + uptime.toMinutesPart() + " min";
    }

    private void printClients() {
        var clients = clientRegistry.list();
        System.out.println(clients.size() + " connected client(s)");
        for (ClientRegistry.ClientInfo c : clients) {
            System.out.printf("%s  %-30s %-15s connected %s, last seen %s%n",
                    c.id(), c.email(), c.address(), c.connectedAt().withNano(0), c.lastSeenAt().withNano(0));
        }
    }

    private void disconnect(String[] words) {
        if (words.length != 2) {
            System.out.println("Usage: disconnect <client id>  (see 'clients')");
            return;
        }
        clientRegistry.forceDisconnect(words[1]).ifPresentOrElse(
                c -> System.out.println("Disconnected " + c.email() + ". Their next request will be refused."),
                () -> System.out.println("No connected client with id " + words[1]));
    }
}
