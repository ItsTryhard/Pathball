// pitchsize.js - okienko wyboru rozmiaru boiska (szerokość i wysokość w punktach).
// Wczytywane przez script.js dopiero wtedy, gdy jest potrzebne (chooseSize).
// Ma własne style, więc nie zależy od wyglądu innych okienek.

(function () {
    const style = document.createElement("style");
    style.textContent = `
        .pitchSizeOverlay {
            position: fixed;
            inset: 0;
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(8, 13, 24, 0.82);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
        }

        .pitchSizeCard {
            width: min(100%, 360px);
            max-height: calc(100dvh - 40px);
            overflow-y: auto;
            padding: 28px 22px 24px;
            text-align: center;
            color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.25);
            border-radius: 24px;
            background: linear-gradient(145deg, rgba(24, 35, 57, 0.96), rgba(11, 18, 32, 0.98));
            box-shadow: 0 32px 90px rgba(0, 0, 0, 0.5);
        }

        .pitchSizeTitle {
            margin: 0 0 8px;
            color: #93c5fd;
            font-size: 13px;
            font-weight: 800;
            letter-spacing: 0.28em;
        }

        .pitchSizeHint {
            margin: 0 0 14px;
            color: #a7b3c7;
            font-size: 14px;
        }

        .pitchSizeLabel {
            margin: 14px 0 8px;
            color: #cbd5e1;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.08em;
        }

        .pitchSizeSliderRow {
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .pitchSizeSlider {
            flex: 1;
            min-width: 0;
            accent-color: #3b82f6;
        }

        .pitchSizeSliderValue {
            min-width: 2ch;
            color: #f8fafc;
            font-weight: 800;
        }

        .pitchSizeSummary {
            margin: 18px 0 4px;
            font-size: 26px;
            font-weight: 800;
        }

        .pitchSizeNote {
            margin: 0 0 16px;
            color: #94a3b8;
            font-size: 12px;
        }

        .pitchSizeCard button.pitchSizeAction {
            display: block;
            width: 210px;
            margin: 8px auto 0;
        }

        .pitchSizeCard button.pitchSizeStart {
            background: linear-gradient(135deg, #16a34a, #15803d);
        }

        .pitchSizeCard button.pitchSizeStandard,
        .pitchSizeCard button.pitchSizeBack {
            border-color: rgba(148, 163, 184, 0.2);
            background: rgba(51, 65, 85, 0.8);
            box-shadow: none;
        }
    `;
    document.head.appendChild(style);

    let overlay = null;

    window.hideSizeSelect = function () {
        if (overlay) {
            overlay.remove();
            overlay = null;
        }
    };

    function text(tag, className, content) {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = content;
        return element;
    }

    // cols, rows: zaznaczony rozmiar na start, standard: zwykły rozmiar trybu ({cols, rows}),
    // colsList, rowsList: dostępne wartości, onChoose(cols, rows): po kliknięciu Start, onBack(): przycisk Back
    window.showSizeSelect = function ({ cols, rows, standard, colsList, rowsList, onChoose, onBack }) {
        window.hideSizeSelect();

        const widths = colsList || [5, 7, 9, 11, 13];
        const heights = rowsList || [7, 9, 11, 13, 15];
        const normal = standard || { cols: 9, rows: 11 };
        const state = { cols: cols || normal.cols, rows: rows || normal.rows };

        const summary = text("div", "pitchSizeSummary", "");
        const note = text("p", "pitchSizeNote", "");
        const sliders = [];

        function refresh() {
            for (const slider of sliders) {
                const index = slider.values.indexOf(state[slider.axis]);
                slider.element.value = String(index < 0 ? 0 : index);
                slider.valueElement.textContent = String(state[slider.axis]);
            }

            summary.textContent = state.cols + " × " + state.rows;
            note.textContent = state.cols === normal.cols && state.rows === normal.rows
                ? "Standard size"
                : "Standard is " + normal.cols + " × " + normal.rows;
        }

        function row(label, axis, values) {
            const id = "pitchSize" + axis;
            const labelElement = text("label", "pitchSizeLabel", label);
            labelElement.htmlFor = id;

            const slider = document.createElement("input");
            slider.className = "pitchSizeSlider";
            slider.id = id;
            slider.type = "range";
            slider.min = "0";
            slider.max = String(values.length - 1);
            slider.step = "1";
            slider.setAttribute("aria-label", label + " in points");

            const valueElement = text("output", "pitchSizeSliderValue", "");
            valueElement.htmlFor = id;
            slider.oninput = () => {
                state[axis] = values[Number(slider.value)];
                refresh();
            };

            sliders.push({ axis, values, element: slider, valueElement });
            const sliderRow = document.createElement("div");
            sliderRow.className = "pitchSizeSliderRow";
            sliderRow.append(slider, valueElement);

            return [labelElement, sliderRow];
        }

        const start = text("button", "pitchSizeAction pitchSizeStart", "Start");
        start.onclick = () => {
            window.hideSizeSelect();
            onChoose(state.cols, state.rows);
        };

        const reset = text("button", "pitchSizeAction pitchSizeStandard", "Standard size");
        reset.onclick = () => {
            state.cols = normal.cols;
            state.rows = normal.rows;
            refresh();
        };

        const back = text("button", "pitchSizeAction pitchSizeBack", "Back");
        back.onclick = () => {
            window.hideSizeSelect();
            if (onBack) onBack();
        };

        const card = document.createElement("div");
        card.className = "pitchSizeCard";
        card.append(
            text("p", "pitchSizeTitle", "PITCH SIZE"),
            text("p", "pitchSizeHint", "Width and height in points"),
            ...row("WIDTH", "cols", widths),
            ...row("HEIGHT", "rows", heights),
            summary,
            note,
            start,
            reset,
            back
        );

        overlay = document.createElement("div");
        overlay.className = "pitchSizeOverlay";
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        refresh();
        start.focus();
    };
})();
