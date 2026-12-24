package com.qvorum.server.controller;

import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

class LiveClient extends TextWebSocketHandler {

    private final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
    private final CompletableFuture<Integer> closeCode = new CompletableFuture<>();
    private WebSocketSession connection;

    static LiveClient connect(int port, String token) throws Exception {
        LiveClient client = new LiveClient();
        client.connection = new StandardWebSocketClient()
                .execute(client, "ws://localhost:" + port + "/ws?token=" + token)
                .get(10, TimeUnit.SECONDS);
        client.send("CONNECT\naccept-version:1.2\nhost:localhost\n\n");
        client.nextFrame();
        return client;
    }

    void subscribe(String destination) throws Exception {
        send("SUBSCRIBE\nid:0\ndestination:" + destination + "\n\n");
    }

    void send(String frame) throws Exception {
        connection.sendMessage(new TextMessage(frame + "\0"));
    }

    String nextFrame() throws InterruptedException {
        return frames.poll(10, TimeUnit.SECONDS);
    }

    String nextFrameWithin(long millis) throws InterruptedException {
        return frames.poll(millis, TimeUnit.MILLISECONDS);
    }

    int waitForCloseCode() throws Exception {
        return closeCode.get(10, TimeUnit.SECONDS);
    }

    boolean isOpen() {
        return connection.isOpen();
    }

    void close() throws Exception {
        connection.close();
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if (!message.getPayload().isBlank()) {
            frames.add(message.getPayload());
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        closeCode.complete(status.getCode());
    }
}
