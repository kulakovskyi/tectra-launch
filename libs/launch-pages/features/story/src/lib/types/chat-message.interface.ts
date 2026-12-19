/** One line of the launch chat. */
export interface ChatMessage {
  readonly id: number;
  readonly name: string;
  readonly flag: string;
  readonly color: string;
  readonly text: string;
}
