/// <reference types="vite/client" />
import { createRoot } from "react-dom/client";
import { RoomProvider } from "../../game/room";
import App from "./App";
import "./styles.css";

const endpoint = import.meta.env.VITE_ROOM_SERVER ?? "";

createRoot(document.getElementById("root")!).render(
  <RoomProvider endpoint={endpoint}><App /></RoomProvider>
);
