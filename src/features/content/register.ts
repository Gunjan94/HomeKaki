import { startAlertNotifications } from './notifications/alert-notifier';
import { installForegroundHandler } from './notifications/adapter';

/** Called once at app start. Register this feature's contract implementations here. */
export function register(): void {
  installForegroundHandler();
  startAlertNotifications();
}
