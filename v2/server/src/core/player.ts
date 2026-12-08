import type { User } from "./user.js";

export class Player {
  protected _user: User;

  constructor(user: User) {
    this._user = user;
  }

  get user() {
    return this._user;
  }
}
