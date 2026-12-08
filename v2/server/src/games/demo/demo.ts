import { MessageRoom, Game, type Server, type User } from "../../core/core.js";

export class Demo extends Game {
  //declare new message room
  private playerchat: MessageRoom = new MessageRoom();

  constructor(server: Server, name: string, uid: string) {
    //first argument is minimum player count, second is maximum player count
    super(
      server,
      3,
      6,
      "Demo",
      name,
      uid,
      "Moonhowl-Demo",
      "Moonhowl contributors",
    );
    //add the new message room to the game
    super.addMessageRoom(this.playerchat);
  }

  public start() {
    this.beforeStart();
  }

  public end() {
    this.afterEnd();
  }

  public addUser(user: User) {
    //add player to message room
    this.playerchat.addUser(user);
    super.addUser(user);
  }

  public receive(user: User, msg: string) {
    //direct player's message to message room
    this.playerchat.receive(user, user.username + ": " + msg);
    //direct player's message to the end chat (for when the game is over)
    this.endChat.receive(user, user.username + ": " + msg);
  }

  public resendData(_user: User) {}
}
