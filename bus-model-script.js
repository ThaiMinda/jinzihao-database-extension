(() => {
    const BUS_NUMBER_PATTERN = /(?<![A-Za-z0-9])\d{5}(?![A-Za-z0-9])/g;
    const SKIP_SELECTOR = "script, style, noscript, textarea, select, option, code, pre, svg, .bus-model-annotation";

    function getBusModel(busNumber) {
        for (const [model, first, last] of busModelRanges) {
            if (busNumber >= first && busNumber <= last) return model;
        }
        return "";
    }

    function annotateTextNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.isContentEditable || parent.closest(SKIP_SELECTOR)) return;

        const value = node.nodeValue;
        BUS_NUMBER_PATTERN.lastIndex = 0;
        if (!BUS_NUMBER_PATTERN.test(value)) return;

        BUS_NUMBER_PATTERN.lastIndex = 0;
        const fragment = document.createDocumentFragment();
        let previousEnd = 0;

        for (const match of value.matchAll(BUS_NUMBER_PATTERN)) {
            const number = match[0];
            fragment.append(document.createTextNode(value.slice(previousEnd, match.index)));

            const wrapper = document.createElement("span");
            wrapper.className = "bus-model-annotation";
            wrapper.append(document.createTextNode(number));
            const label = document.createElement("span");
            label.style.cssText = "color:var(--bs-secondary-color,#666);font-size:0.85em;white-space:nowrap;";
            label.textContent = ` ${getBusModel(Number(number))}`;
            wrapper.append(label);
            fragment.append(wrapper);
            previousEnd = match.index + number.length;
        }

        fragment.append(document.createTextNode(value.slice(previousEnd)));
        node.replaceWith(fragment);
    }

    function scan(root) {
        if (root.nodeType === Node.TEXT_NODE) {
            annotateTextNode(root);
            return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE || root.matches(SKIP_SELECTOR)) return;

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);
        for (const node of textNodes) annotateTextNode(node);
    }

    function start() {
        if (!document.body) return;
        scan(document.body);

        const pending = new Set();
        let scheduled = false;
        const flush = () => {
            scheduled = false;
            for (const node of pending) {
                if (node.isConnected) scan(node);
            }
            pending.clear();
        };

        new MutationObserver((records) => {
            for (const record of records) {
                if (record.type === "characterData") pending.add(record.target);
                for (const node of record.addedNodes) pending.add(node);
            }
            if (pending.size && !scheduled) {
                scheduled = true;
                setTimeout(flush, 0);
            }
        }).observe(document.documentElement, {
            childList: true,
            characterData: true,
            subtree: true
        });
    }

    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
