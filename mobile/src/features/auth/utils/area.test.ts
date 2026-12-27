import { resident } from '@/test/fixtures';
import { areaFor } from './area';

it('shows the login page when nobody is logged in', () => {
  expect(areaFor(null)).toBe('login');
});

it('asks for a new password first, whatever the role', () => {
  expect(areaFor({ ...resident, mustChangePassword: true })).toBe('changePassword');
  expect(areaFor({ ...resident, roles: ['ADMINISTRATOR'], mustChangePassword: true })).toBe('changePassword');
});

it('lets in residents, also when they are the president', () => {
  expect(areaFor(resident)).toBe('resident');
  expect(areaFor({ ...resident, roles: ['PRESIDENT', 'RESIDENT'] })).toBe('resident');
});

it('sends an administrator and a president without an apartment to the web app', () => {
  expect(areaFor({ ...resident, roles: ['ADMINISTRATOR'] })).toBe('webOnly');
  expect(areaFor({ ...resident, roles: ['PRESIDENT'] })).toBe('webOnly');
});
