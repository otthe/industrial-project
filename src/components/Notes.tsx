import { useState } from "react";
import style from "./notes.module.css";

export default function Chart() {
    const [activeTab, setActiveTab] = useState<"notes" | "events">("notes");

    return (
        <div className={style.container}>
            <h2>{activeTab === "notes" ? "Notes" : "Events"}</h2>
            <div className={style.tabs}>
                <button onClick={() => setActiveTab("notes")}>
                    Notes
                </button>
                <button onClick={() => setActiveTab("events")}>
                    Events
                </button>
            </div>
            <div className={style.tabContent}>
                {activeTab === "notes" && 
                <div>
                    <p>notes tab</p>
                    <p>notes go here</p>
                </div>
                }
                {activeTab === "events" && 
                <div>
                    <p>events tab</p>
                    <p>events go here</p>
                </div>
                }
            </div>
        </div>
    )
}