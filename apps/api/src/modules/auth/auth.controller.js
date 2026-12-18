import { BaseController } from '../../core/BaseController.js';
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  setSessionCookie,
} from '../../middleware/authenticate.js';
import { readGuestCartId } from '../../middleware/cartSession.js';

export class AuthController extends BaseController {
  #service;
  #secure;

  /**
   * @param {import('./auth.service.js').AuthService} authService
   * @param {{ secure: boolean }} options cookies get the Secure flag in production
   */
  constructor(authService, { secure }) {
    super();
    this.#service = authService;
    this.#secure = secure;
  }

  async register(req, res) {
    const session = await this.#service.register(req.validated.body, {
      guestCartId: readGuestCartId(req),
    });
    setSessionCookie(res, session.token, { secure: this.#secure });
    this.created(res, { user: session.user });
  }

  async login(req, res) {
    const session = await this.#service.login(req.validated.body, {
      guestCartId: readGuestCartId(req),
    });
    setSessionCookie(res, session.token, { secure: this.#secure });
    this.ok(res, { user: session.user });
  }

  async logout(req, res) {
    await this.#service.logout(req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions({ secure: this.#secure }));
    this.ok(res, { user: null });
  }

  /** Current user, or `{ user: null }` for guests (not a 401, so the UI can just ask). */
  async me(req, res) {
    this.ok(res, { user: req.user ?? null });
  }
}
