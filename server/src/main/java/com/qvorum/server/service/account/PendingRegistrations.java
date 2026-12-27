package com.qvorum.server.service.account;

import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class PendingRegistrations {

    private final UserRepository userRepository;
    private final AssociationRepository associationRepository;

    public PendingRegistrations(UserRepository userRepository, AssociationRepository associationRepository) {
        this.userRepository = userRepository;
        this.associationRepository = associationRepository;
    }

    public boolean makeEmailAvailable(String email) {
        return discardIfPending(userRepository.findAndLockFirstByEmailIgnoreCase(email));
    }

    public boolean makeFiscalCodeAvailable(String fiscalCode, Long ownAssociationId) {
        String digits = fiscalCode.replaceFirst("^RO", "");
        return associationRepository.findFirstByFiscalCodeIn(List.of(digits, "RO" + digits))
                .filter(association -> !association.getId().equals(ownAssociationId))
                .map(association -> discardIfPending(
                        userRepository.findAndLockById(association.getAdministrator().getId())))
                .orElse(true);
    }

    private boolean discardIfPending(Optional<User> owner) {
        if (owner.isEmpty()) {
            return true;
        }
        if (!owner.get().isAwaitingEmailConfirmation()) {
            return false;
        }
        associationRepository.deleteByAdministratorId(owner.get().getId());
        userRepository.delete(owner.get());
        userRepository.flush();
        return true;
    }
}
