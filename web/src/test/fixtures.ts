// Sample data for tests. Build variations with spreads: { ...resident, mustChangePassword: true }.
import type { User } from '@qvorum/shared'

export const resident: User = {
  id: 2,
  firstName: 'Ana',
  lastName: 'Popescu',
  email: 'resident@qvorum.test',
  phone: null,
  roles: ['RESIDENT'],
  associationId: 1,
  apartmentId: 2, // apartment number 1, as in the server's seed
  mustChangePassword: false,
}

export const administrator: User = {
  ...resident,
  id: 1,
  firstName: 'Andrei',
  lastName: 'Ionescu',
  email: 'admin@qvorum.test',
  roles: ['ADMINISTRATOR'],
  associationId: null,
  apartmentId: null,
}
