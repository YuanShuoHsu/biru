import type { WaitlistTicketResponse } from "@/types/waitlist";

const STORAGE_KEY = "heldWaitlistTickets";
const MAX_HELD = 20;
const HELD_FOR_MS = 24 * 60 * 60 * 1000;

type HeldTicket = { id: WaitlistTicketResponse["id"]; savedAt: number };

const readHeld = (): HeldTicket[] => {
  try {
    const held: HeldTicket[] = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );

    return held.filter(({ savedAt }) => Date.now() - savedAt < HELD_FOR_MS);
  } catch {
    return [];
  }
};

const writeHeld = (held: HeldTicket[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(held.slice(-MAX_HELD)));
  } catch {}
};

export const heldWaitlistTicketIds = () => readHeld().map(({ id }) => id);

export const holdWaitlistTicket = (id: HeldTicket["id"]) => {
  writeHeld([
    ...readHeld().filter((held) => held.id !== id),
    { id, savedAt: Date.now() },
  ]);
};

export const releaseWaitlistTickets = (ids: HeldTicket["id"][]) => {
  writeHeld(readHeld().filter((held) => !ids.includes(held.id)));
};
