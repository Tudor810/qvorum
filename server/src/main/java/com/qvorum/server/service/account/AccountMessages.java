package com.qvorum.server.service.account;

import com.qvorum.server.integration.EmailService;
import com.qvorum.server.integration.SmsService;
import com.qvorum.server.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class AccountMessages {

    private final EmailService emailService;
    private final SmsService smsService;
    private final String webUrl;

    public AccountMessages(
            EmailService emailService, SmsService smsService, @Value("${qvorum.web-url}") String webUrl) {
        this.emailService = emailService;
        this.smsService = smsService;
        this.webUrl = webUrl;
    }

    public void sendWelcome(User user, String temporaryPassword) {
        emailService.send(user.getEmail(), "Your Qvorum account", """
                Hello %s,

                The administrator of your building created a Qvorum account for you.

                Email: %s
                Temporary password: %s

                Log in at %s and choose your own password.
                """.formatted(user.getFirstName(), user.getEmail(), temporaryPassword, webUrl));
    }

    public void sendNewPassword(User user, String temporaryPassword) {
        emailService.send(user.getEmail(), "Your new Qvorum password", """
                Hello %s,

                The administrator of your building reset the password of your Qvorum account.

                Email: %s
                Temporary password: %s

                Log in at %s and choose your own password.
                """.formatted(user.getFirstName(), user.getEmail(), temporaryPassword, webUrl));
    }

    public void announceEmailChange(User user, String recipient) {
        emailService.send(recipient, "Your Qvorum login details were changed", """
                Hello %s,

                The administrator of your building changed the email of your Qvorum account to %s.

                If you did not ask for this change, contact your administrator.
                """.formatted(user.getFirstName(), user.getEmail()));
    }

    public void announceChangeBySms(User user) {
        if (user.getPhone() != null) {
            smsService.send(user.getPhone(), "The administrator changed your Qvorum login details. "
                    + "If you did not ask for this change, contact your administrator.");
        }
    }
}
