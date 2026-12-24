import "@oepnvnet/style/grund.css";
import "./seite.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { starte } from "./lib/weg.svelte.ts";

starte();
mount(App, { target: document.getElementById("seite")! });
