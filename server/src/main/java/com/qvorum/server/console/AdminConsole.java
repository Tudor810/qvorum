package com.qvorum.server.console;

import com.qvorum.server.model.Role;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.monitoring.ClientRegistry.ClientInfo;
import com.qvorum.server.monitoring.ServerState;
import java.time.Duration;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Scanner;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class AdminConsole {

    private static final Logger log = LoggerFactory.getLogger(AdminConsole.class);
    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.systemDefault());

    private final ClientRegistry clientRegistry;
    private final ServerState serverState;
    private final HistoryCommands historyCommands;
    private final ApplicationContext context;
    private final boolean enabled;

    public AdminConsole(
            ClientRegistry clientRegistry,
            ServerState serverState,
            HistoryCommands historyCommands,
            ApplicationContext context,
            @Value("${qvorum.console.enabled}") boolean enabled) {
        this.clientRegistry = clientRegistry;
        this.serverState = serverState;
        this.historyCommands = historyCommands;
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
        try {
            run(line.trim().split("\\s+"));
        } catch (RuntimeException e) {
            log.error("A console command failed", e);
            System.out.println("The command failed. See the server log.");
        }
    }

    private void run(String[] words) {
        switch (words[0]) {
            case "help" -> printHelp();
            case "status" -> printStatus();
            case "stop" -> stopServer();
            case "start" -> startServer();
            case "clients" -> printClients();
            case "disconnect" -> disconnect(words);
            case "history" -> historyCommands.show(List.of(words));
            case "export" -> historyCommands.export(List.of(words));
            case "exit" -> System.exit(SpringApplication.exit(context));
            case "" -> { }
            default -> System.out.println("Unknown command. Type 'help'.");
        }
    }

    private static void printHelp() {
        System.out.println("status");
        System.out.println("stop | start");
        System.out.println("clients");
        System.out.println("disconnect <client id>");
        System.out.println("history <yyyy-mm-dd hh:mm> <yyyy-mm-dd hh:mm> [client id]");
        System.out.println("export <yyyy-mm-dd hh:mm> <yyyy-mm-dd hh:mm> [client id] <file.csv>");
        System.out.println("exit");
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
        List<ClientInfo> clients = clientRegistry.list();
        System.out.println(clients.size() == 1 ? "1 connected client" : clients.size() + " connected clients");
        if (clients.isEmpty()) {
            return;
        }
        List<List<String>> rows = new ArrayList<>();
        rows.add(List.of("CLIENT ID", "USER", "ROLE", "APP", "IP ADDRESS", "CONNECTED SINCE", "LAST SEEN"));
        clients.forEach(client -> rows.add(describe(client)));
        System.out.print(TextTable.format(rows));
    }

    private static List<String> describe(ClientInfo client) {
        return List.of(
                client.id(),
                client.email(),
                client.roles().stream().sorted(Comparator.reverseOrder()).map(Role::name).collect(Collectors.joining(", ")),
                client.device().app().name(),
                client.device().address(),
                TIME.format(client.connectedAt()),
                TIME.format(client.lastSeenAt()));
    }

    private void disconnect(String[] words) {
        if (words.length != 2) {
            System.out.println("Usage: disconnect <client id>  (see 'clients')");
            return;
        }
        clientRegistry.forceDisconnect(words[1]).ifPresentOrElse(
                client -> System.out.println("Disconnected " + client.email() + "."),
                () -> System.out.println("Unknown client: " + words[1]));
    }
}
