import { render } from "preact";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./styles/app.css";
import { App } from "./ui/app";

window.addEventListener("unhandledrejection", (e) => console.error("unhandled", e.reason));
render(<App />, document.getElementById("app")!);
