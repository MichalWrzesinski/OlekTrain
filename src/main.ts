import "./styles/main.css";
import { createApp } from "./ui/app";

document.documentElement.dataset.build = __APP_VERSION__;
createApp(document);
