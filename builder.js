/* ============================================================
   Self-Building Portfolio Engine v2.0 (Single-Canvas 60fps)
   - 11-14 multiplayer cursors (pre-rendered sprites on 1 canvas)
   - Live Figma wireframe box drawing + corner handles + dimensions
   - Live character-by-character text typing with glowing caret
   - Live image/asset drag-and-drop from off-screen into frames
   - ~5.8s-6.3s per section, build-once persistence, zero reflows
   ============================================================ */
(function () {
    "use strict";

    const root = document.documentElement;
    const reduceMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
        window.SelfBuilder = {
            enabled: false,
            startHero: function () {},
            isBuilt: function () { return true; }
        };
        return;
    }

    const STORAGE_KEY = "sb_built_sections_v2";
    const PAGE_KEY =
        (location.pathname.split("/").pop() || "index.html").toLowerCase();

    /* Clear built cache on explicit page reload so refresh always replays */
    try {
        const navEntries =
            performance.getEntriesByType &&
            performance.getEntriesByType("navigation");
        if (navEntries && navEntries[0] && navEntries[0].type === "reload") {
            sessionStorage.removeItem(STORAGE_KEY);
        }
    } catch (e) {}

    function loadBuiltSet() {
        try {
            const raw = sessionStorage.getItem(STORAGE_KEY);
            return new Set(raw ? JSON.parse(raw) : []);
        } catch (e) {
            return new Set();
        }
    }

    function saveBuiltSet(set) {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
        } catch (e) {}
    }

    const builtSet = loadBuiltSet();
    const secKey = id => PAGE_KEY + ":" + id;

    /* ---------- Agent Roster (14 desktop / 11 mobile / 10 low-fx) ---------- */
    const AGENTS = [
        { name: "Layout", color: "#ff7a3d", ink: "#0a0d22", role: "box" },
        { name: "Type",   color: "#ffb347", ink: "#0a0d22", role: "type" },
        { name: "Assets", color: "#38bdf8", ink: "#0a0d22", role: "media" },
        { name: "Grid",   color: "#7c8cff", ink: "#ffffff", role: "box" },
        { name: "Copy",   color: "#f472b6", ink: "#0a0d22", role: "type" },
        { name: "Media",  color: "#2dd4bf", ink: "#0a0d22", role: "media" },
        { name: "UI",     color: "#34d399", ink: "#0a0d22", role: "place" },
        { name: "Motion", color: "#ff5a4f", ink: "#ffffff", role: "place" },
        { name: "Code",   color: "#a78bfa", ink: "#0a0d22", role: "type" },
        { name: "Style",  color: "#fbbf24", ink: "#0a0d22", role: "place" },
        { name: "Align",  color: "#fb7185", ink: "#0a0d22", role: "box" },
        { name: "Card",   color: "#ff9254", ink: "#0a0d22", role: "box" },
        { name: "Nav",    color: "#60a5fa", ink: "#0a0d22", role: "place" },
        { name: "FX",     color: "#c084fc", ink: "#0a0d22", role: "place" }
    ];

    /* ---------- Math & Easing ---------- */
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const easeInOutCubic = t =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
    const easeOutQuart = t => 1 - Math.pow(1 - t, 4);
    const quadBezier = (p0, p1, p2, t) => {
        const u = 1 - t;
        return u * u * p0 + 2 * u * t * p1 + t * t * p2;
    };

    /* ---------- Canvas & Pre-rendered Sprite System (Zero-Reflow!) ---------- */
    let canvas = null;
    let ctx = null;
    let cw = 0;
    let ch = 0;
    let dpr = 1;
    let cursorSprites = [];
    let ripples = [];
    let guides = { h: -1, v: -1, until: 0 };
    let hud = null;
    let hudText = null;
    let hudBar = null;
    let hudHideTimer = 0;

    function getCursorCount() {
        const isMobile = window.innerWidth < 768;
        const lowFx = root.classList.contains("low-fx");
        if (lowFx) return 10;
        return isMobile ? 11 : 14;
    }

    function drawRoundRect(c, x, y, w, h, r) {
        const rr = Math.min(r, w * 0.5, h * 0.5);
        c.beginPath();
        c.moveTo(x + rr, y);
        c.lineTo(x + w - rr, y);
        c.quadraticCurveTo(x + w, y, x + w, y + rr);
        c.lineTo(x + w, y + h - rr);
        c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        c.lineTo(x + rr, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - rr);
        c.lineTo(x, y + rr);
        c.quadraticCurveTo(x, y, x + rr, y);
        c.closePath();
    }

    function buildCursorSprites() {
        const isMob = window.innerWidth < 768;
        const sc = isMob ? 0.84 : 1;
        const spriteDpr = Math.min(window.devicePixelRatio || 1, 2);
        cursorSprites = AGENTS.map(ag => {
            const w = Math.ceil(96 * sc);
            const h = Math.ceil(42 * sc);
            const off = document.createElement("canvas");
            off.width = Math.ceil(w * spriteDpr);
            off.height = Math.ceil(h * spriteDpr);
            const oc = off.getContext("2d");
            if (!oc) return { canvas: off, w, h };
            oc.scale(spriteDpr * sc, spriteDpr * sc);

            /* Pointer Arrow with crisp dark outline + subtle inner sheen */
            oc.save();
            oc.shadowColor = "rgba(0,0,0,0.42)";
            oc.shadowBlur = 5;
            oc.shadowOffsetY = 2;
            oc.beginPath();
            oc.moveTo(2, 2);
            oc.lineTo(16.8, 12.2);
            oc.lineTo(9.8, 13.5);
            oc.lineTo(6.8, 20.4);
            oc.closePath();
            oc.fillStyle = ag.color;
            oc.fill();
            oc.lineWidth = 1.6;
            oc.lineJoin = "round";
            oc.strokeStyle = "#0a0d22";
            oc.stroke();
            oc.restore();

            /* Pill Tag */
            oc.font = '700 10px "Inter", "Segoe UI", system-ui, sans-serif';
            const tw = oc.measureText(ag.name).width;
            const px = 14;
            const py = 15;
            const pw = tw + 12;
            const ph = 18;

            oc.save();
            oc.shadowColor = "rgba(0,0,0,0.38)";
            oc.shadowBlur = 7;
            oc.shadowOffsetY = 2;
            drawRoundRect(oc, px, py, pw, ph, 6);
            oc.fillStyle = ag.color;
            oc.fill();
            oc.restore();

            oc.fillStyle = ag.ink;
            oc.textBaseline = "middle";
            oc.fillText(ag.name, px + 6, py + ph * 0.5 + 0.5);

            return { canvas: off, w, h };
        });
    }

    function sizeCanvas() {
        if (!canvas || !ctx) return;
        const isMob = window.innerWidth < 768;
        dpr = Math.min(window.devicePixelRatio || 1, isMob ? 1.5 : 2);
        cw = window.innerWidth;
        ch = window.innerHeight;
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function ensureCanvas() {
        if (canvas) return;
        canvas = document.createElement("canvas");
        canvas.id = "sb-canvas";
        canvas.setAttribute("aria-hidden", "true");
        ctx = canvas.getContext("2d", { alpha: true });
        sizeCanvas();
        buildCursorSprites();

        hud = document.createElement("div");
        hud.className = "sb-hud";
        hud.setAttribute("aria-hidden", "true");
        hud.innerHTML =
            '<span class="sb-hud-dot"></span>' +
            '<span class="sb-hud-text">Building...</span>' +
            '<span class="sb-hud-bar"><i></i></span>';
        hudText = hud.querySelector(".sb-hud-text");
        hudBar = hud.querySelector(".sb-hud-bar i");

        document.body.appendChild(canvas);
        document.body.appendChild(hud);

        let rt = 0;
        window.addEventListener("resize", () => {
            clearTimeout(rt);
            rt = setTimeout(() => {
                sizeCanvas();
                buildCursorSprites();
            }, 180);
        });
    }

    function addRipple(vx, vy, color, now) {
        if (ripples.length > 16) ripples.shift();
        ripples.push({ x: vx, y: vy, color, t0: now, dur: 460 });
    }

    function flashGuides(vx, vy, now) {
        if (root.classList.contains("low-fx")) return;
        guides.h = vy;
        guides.v = vx;
        guides.until = now + 280;
    }

    function showHud(label, count) {
        if (!hud) return;
        clearTimeout(hudHideTimer);
        hud.classList.remove("done");
        hudText.textContent = "Building " + label + " · " + count + " cursors";
        hudBar.style.transform = "scaleX(0.02)";
        hud.classList.add("show");
    }

    function updateHud(progress) {
        if (!hudBar) return;
        hudBar.style.transform =
            "scaleX(" + clamp(progress, 0.02, 1).toFixed(3) + ")";
    }

    function finishHud(label) {
        if (!hud) return;
        hud.classList.add("done");
        hudText.textContent = label + " built";
        hudBar.style.transform = "scaleX(1)";
        clearTimeout(hudHideTimer);
        hudHideTimer = setTimeout(() => {
            hud.classList.remove("show");
        }, 900);
    }

    /* ---------- Live Text-Node Typewriter (Preserves All HTML & Gradients!) ---------- */
    const typedRegistry = new Map(); /* el -> { nodes: [{node, full}], totalLen, lastShown } */

    function collectTypeableTextNodes(el) {
        const nodes = [];
        let totalLen = 0;
        const walk = n => {
            if (!n) return;
            if (n.nodeType === 3) {
                const txt = n.nodeValue || "";
                if (txt.trim().length > 0) {
                    nodes.push({ node: n, full: txt });
                    totalLen += txt.length;
                }
                return;
            }
            if (n.nodeType === 1) {
                /* Skip script.js live-animated nodes & icons */
                if (
                    n.id === "scrambleWord" ||
                    n.id === "typedText" ||
                    (n.classList &&
                        (n.classList.contains("hero-type") ||
                            n.classList.contains("caret") ||
                            n.classList.contains("dot-blink"))) ||
                    n.tagName === "SVG" ||
                    n.tagName === "I"
                ) {
                    return;
                }
                for (let i = 0; i < n.childNodes.length; i++) {
                    walk(n.childNodes[i]);
                }
            }
        };
        walk(el);
        return { nodes, totalLen, lastShown: -1 };
    }

    function prepareTyping(el) {
        if (typedRegistry.has(el)) return typedRegistry.get(el);
        const rec = collectTypeableTextNodes(el);
        if (rec.totalLen === 0) return null;
        /* Keep container height stable while typing by clearing only on active start */
        typedRegistry.set(el, rec);
        return rec;
    }

    function setTypedProgress(el, frac) {
        const rec = typedRegistry.get(el);
        if (!rec || !rec.totalLen) return;
        const targetChars = Math.round(clamp(frac, 0, 1) * rec.totalLen);
        if (targetChars === rec.lastShown) return;
        rec.lastShown = targetChars;

        let rem = targetChars;
        for (let i = 0; i < rec.nodes.length; i++) {
            const item = rec.nodes[i];
            const len = item.full.length;
            if (rem >= len) {
                if (item.node.nodeValue !== item.full) {
                    item.node.nodeValue = item.full;
                }
                rem -= len;
            } else if (rem > 0) {
                item.node.nodeValue = item.full.slice(0, rem);
                rem = 0;
            } else {
                if (item.node.nodeValue !== "") {
                    item.node.nodeValue = "";
                }
            }
        }
    }

    function restoreTypedText(el) {
        const rec = typedRegistry.get(el);
        if (!rec) return;
        for (let i = 0; i < rec.nodes.length; i++) {
            const item = rec.nodes[i];
            if (item.node.nodeValue !== item.full) {
                item.node.nodeValue = item.full;
            }
        }
        rec.lastShown = rec.totalLen;
        el.classList.remove("sb-typing");
    }

    /* ---------- Detect Target Mode: media | type | box | place ---------- */
    function detectTargetMeta(el) {
        const cls = el.classList;
        /* Image / Media drop-in targets */
        if (
            cls.contains("hero-stage") ||
            cls.contains("phone") ||
            cls.contains("powered")
        ) {
            const img = el.querySelector ? el.querySelector("img") : null;
            let label = "asset.webp";
            if (el.dataset && el.dataset.title) {
                label = el.dataset.title.replace(/\s+/g, "-").toLowerCase() + ".webp";
            } else if (img && img.getAttribute && img.getAttribute("src")) {
                label = img.getAttribute("src").split("/").pop().split("?")[0] || "image.webp";
            } else if (cls.contains("hero-stage")) {
                label = "profile.webp";
            }
            return { kind: "media", img: img, assetLabel: label };
        }

        /* Live Typing targets (headings, subtitles, eyebrows, code card, leads, about text) */
        if (
            el.tagName === "H1" ||
            el.tagName === "H2" ||
            el.tagName === "H3" ||
            cls.contains("section-title") ||
            cls.contains("section-sub") ||
            cls.contains("hero-eyebrow") ||
            cls.contains("eyebrow") ||
            cls.contains("lead") ||
            cls.contains("about-text") ||
            cls.contains("code-card") ||
            (el.tagName === "P" && !cls.contains("secure"))
        ) {
            return { kind: "type" };
        }

        /* Wireframe Box targets (cards, flows, form fields, top bar) */
        if (
            cls.contains("project-card") ||
            cls.contains("skill-card") ||
            cls.contains("fs-flow") ||
            cls.contains("field") ||
            cls.contains("stat") ||
            cls.contains("card-head")
        ) {
            return { kind: "box" };
        }

        return { kind: "place" };
    }

    /* ---------- Section Management ---------- */
    const sections = [];
    const sectionMap = new Map();
    let activeJob = null;
    let rafId = 0;
    let heroStarted = false;
    let heroWaiting = false;
    const liveCursorPos = AGENTS.map(() => ({ x: -120, y: -120, op: 0 }));

    function collectTargets(rootEl, selectors) {
        const out = [];
        const seen = new Set();
        selectors.forEach(sel => {
            const list = sel.startsWith("@")
                ? document.querySelectorAll(sel.slice(1))
                : rootEl.querySelectorAll(sel);
            list.forEach(el => {
                if (!el || seen.has(el)) return;
                seen.add(el);
                out.push(el);
            });
        });
        return out;
    }

    function markTargetBuilt(el, withFlash) {
        if (!el) return;
        restoreTypedText(el);
        if (el.classList.contains("sb-built")) return;
        el.classList.remove("sb-pending", "sb-drafting", "sb-dropping");
        el.classList.add("sb-built");

        if (
            el.classList.contains("reveal-up") ||
            el.classList.contains("reveal-left") ||
            el.classList.contains("reveal-right") ||
            el.classList.contains("reveal-zoom") ||
            el.classList.contains("reveal-pop") ||
            el.classList.contains("social-links")
        ) {
            el.classList.add("visible");
        }

        if (withFlash && !root.classList.contains("low-fx")) {
            el.classList.add("sb-lock-flash");
            setTimeout(() => el.classList.remove("sb-lock-flash"), 580);
        }

        setTimeout(() => el.classList.add("sb-settled"), 620);

        try {
            el.dispatchEvent(new CustomEvent("sb:built", { bubbles: true }));
        } catch (e) {}
    }

    function markTargetDrafting(el) {
        if (!el || el.classList.contains("sb-built")) return;
        el.classList.remove("sb-pending");
        el.classList.add("sb-drafting");
    }

    function finalizeSection(sec) {
        if (!sec || sec.state === "built") return;
        sec.state = "built";
        clearTimeout(sec.safetyTimer);
        sec.targets.forEach(el => markTargetBuilt(el, false));
        sec.el.dataset.sbState = "built";
        builtSet.add(secKey(sec.id));
        saveBuiltSet(builtSet);
    }

    /* ---------- Single-Pass Measurement (Zero Reflow in rAF) ---------- */
    function measureTargets(targets) {
        const sx = window.scrollX || 0;
        const sy = window.scrollY || 0;
        const vw = window.innerWidth;
        const rects = [];

        for (let i = 0; i < targets.length; i++) {
            const el = targets[i];
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) continue;
            const meta = detectTargetMeta(el);
            const isPending = el.classList.contains("sb-pending");
            const isMedia = meta.kind === "media";
            const sc = isPending ? (isMedia ? 0.84 : 0.95) : 1;
            const dy = isPending ? (isMedia ? -24 : 18) : 0;
            const dx = isPending && isMedia ? 36 : 0;
            const w = Math.max(24, r.width / sc);
            const h = Math.max(18, r.height / sc);
            const cx = r.left + r.width * 0.5 + sx - dx;
            const cy = r.top + r.height * 0.5 + sy - dy;
            if (cx + w * 0.5 < -60 || cx - w * 0.5 > vw + sx + 60) continue;
            rects.push({
                el,
                meta,
                x: cx - w * 0.5,
                y: cy - h * 0.5,
                w,
                h,
                cx,
                cy
            });
        }
        return rects;
    }

    function edgePoint(index, scrollY) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const side = index % 4;
        const frac = ((index * 0.6180339) % 1) * 0.78 + 0.11;
        if (side === 0) return { x: -56, y: scrollY + vh * frac };
        if (side === 1) return { x: vw + 56, y: scrollY + vh * frac };
        if (side === 2) return { x: vw * frac, y: scrollY - 56 };
        return { x: vw * frac, y: scrollY + vh + 56 };
    }

    /* ---------- Build Realistic 5.8s - 6.3s Multi-Cursor Choreography ---------- */
    function buildTimeline(sec) {
        const count = getCursorCount();
        const rects = measureTargets(sec.targets);
        if (!rects.length) {
            finalizeSection(sec);
            return null;
        }

        const sy = window.scrollY || 0;
        const totalDuration = sec.id === "hero" ? 6200 : 5800;
        const buildEnd = totalDuration - 980;
        const nTargets = rects.length;

        /* Pick specialized cursors for media / type / box / place */
        const byRole = { box: [], type: [], media: [], place: [] };
        for (let c = 0; c < count; c++) {
            byRole[AGENTS[c].role].push(c);
        }
        const roleCursorIdx = { box: 0, type: 0, media: 0, place: 0 };
        const pickCursorFor = kind => {
            const list = byRole[kind] && byRole[kind].length ? byRole[kind] : [0];
            const idx = list[roleCursorIdx[kind] % list.length];
            roleCursorIdx[kind]++;
            return idx;
        };

        const targetPlans = rects.map((r, idx) => {
            const kind = r.meta.kind;
            const frac = nTargets > 1 ? idx / (nTargets - 1) : 0;
            const startMs = 300 + frac * (buildEnd - 1450);
            const dur =
                kind === "media"
                    ? 1050
                    : kind === "type"
                      ? 1100
                      : kind === "box"
                        ? 760
                        : 440;
            const lockMs = Math.min(startMs + dur, buildEnd);

            /* Prepare live typing text nodes upfront */
            let typeRec = null;
            if (kind === "type") {
                typeRec = prepareTyping(r.el);
            }

            return {
                rect: r,
                idx,
                kind: kind === "type" && !typeRec ? "box" : kind,
                startMs,
                lockMs,
                leadCursor: pickCursorFor(kind),
                drafted: false,
                typingStarted: false,
                dropped: false,
                locked: false
            };
        });

        const tracks = [];
        for (let c = 0; c < count; c++) {
            const prevLive = liveCursorPos[c];
            const entry = edgePoint(c, sy);
            const startPos =
                prevLive.op > 0.25
                    ? { x: prevLive.x, y: prevLive.y + sy }
                    : entry;

            const segs = [];
            let curX = startPos.x;
            let curY = startPos.y;
            let curT = 0;

            const pushMove = (toX, toY, t0, t1, meta) => {
                const dx = toX - curX;
                const dy = toY - curY;
                const dist = Math.hypot(dx, dy) || 1;
                const bend = (c % 2 === 0 ? 1 : -1) * Math.min(95, dist * 0.23);
                const mx = (curX + toX) * 0.5 - (dy / dist) * bend;
                const my = (curY + toY) * 0.5 + (dx / dist) * bend;
                const endT = Math.max(t0 + 60, t1);
                segs.push(
                    Object.assign(
                        {
                            t0,
                            t1: endT,
                            x0: curX,
                            y0: curY,
                            cx: mx,
                            cy: my,
                            x1: toX,
                            y1: toY,
                            mode: "move"
                        },
                        meta || {}
                    )
                );
                curX = toX;
                curY = toY;
                curT = endT;
            };

            const myPlans = targetPlans.filter(p => p.leadCursor === c);

            if (myPlans.length > 0) {
                myPlans.forEach(plan => {
                    const r = plan.rect;
                    const arriveT = Math.max(curT + 140, plan.startMs);

                    if (plan.kind === "media") {
                        /* Fly to off-screen edge to pick up the image asset, then drag it into frame! */
                        const pickPt = edgePoint(c + 1, sy);
                        const grabT = Math.max(curT + 100, arriveT - 260);
                        pushMove(pickPt.x, pickPt.y, curT, grabT, { mode: "move" });
                        pushMove(r.cx, r.cy, grabT, plan.lockMs, {
                            mode: "media-drag",
                            plan
                        });
                    } else if (plan.kind === "type") {
                        /* Glide to left start of text, click, then sweep across while typing live! */
                        const leftX = r.x + 10;
                        const midY = r.y + Math.min(r.h * 0.45, 28);
                        pushMove(leftX, midY, curT, arriveT, { mode: "move" });
                        pushMove(
                            r.x + Math.min(r.w - 10, r.w * 0.92),
                            r.y + Math.min(r.h * 0.72, r.h - 10),
                            arriveT,
                            plan.lockMs,
                            { mode: "type", plan }
                        );
                    } else if (plan.kind === "box") {
                        /* Glide to top-left corner, drag diagonally to bottom-right drawing wireframe */
                        pushMove(r.x, r.y, curT, arriveT, { mode: "move" });
                        pushMove(r.x + r.w, r.y + r.h, arriveT, plan.lockMs, {
                            mode: "drag",
                            plan
                        });
                    } else {
                        /* Crisp click-place */
                        pushMove(r.cx, r.cy, curT, plan.lockMs, {
                            mode: "place",
                            plan
                        });
                    }
                });
            } else {
                /* Collaborative helper cursors: inspect, align & micro-click */
                for (let h = 0; h < 3; h++) {
                    const pick = rects[(c * 3 + h * 2) % nTargets];
                    const t0 = curT + (h === 0 ? 80 + (c % 5) * 90 : 140);
                    const t1 = Math.min(
                        buildEnd - 120,
                        t0 + 980 + ((c + h) % 3) * 240
                    );
                    if (t1 <= t0 + 140) break;
                    const ox =
                        pick.x +
                        pick.w * (0.16 + ((c * 17 + h * 31) % 68) / 100);
                    const oy =
                        pick.y +
                        pick.h * (0.18 + ((c * 23 + h * 19) % 64) / 100);
                    pushMove(ox, oy, t0, t1, {
                        mode: "assist",
                        clickAtEnd: h < 2
                    });
                }
            }

            /* Final QA Polish Pass */
            const qaTarget = rects[(c * 5 + 1) % nTargets];
            const qaT0 = Math.max(curT + 70, buildEnd - 100 + (c % 4) * 65);
            const qaT1 = Math.min(totalDuration - 480, qaT0 + 480);
            if (qaT1 > qaT0 + 100 && qaTarget) {
                pushMove(
                    qaTarget.x + qaTarget.w * (c % 2 === 0 ? 0.86 : 0.14),
                    qaTarget.y + qaTarget.h * 0.5,
                    qaT0,
                    qaT1,
                    { mode: "polish", clickAtEnd: c % 3 === 0 }
                );
            }

            /* Smooth Exit off viewport edge */
            const exit = edgePoint(c + 2, sy);
            const exitT0 = Math.max(curT + 60, totalDuration - 640 + (c % 4) * 55);
            pushMove(exit.x, exit.y, exitT0, totalDuration, { mode: "exit" });

            tracks.push({
                cursorIdx: c,
                segs,
                fired: new Set(),
                clickUntil: 0
            });
        }

        return {
            sec,
            count,
            startTime: performance.now(),
            duration: totalDuration,
            plans: targetPlans,
            tracks
        };
    }

    /* ---------- Canvas Draw Helpers (Ultra-Fast, Zero Reflow) ---------- */
    function drawWireframeBox(bx, by, bw, bh, color, ink, isDashed, labelText) {
        if (bw < 6 || bh < 6) return;
        ctx.save();

        /* Soft tinted fill */
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.065;
        drawRoundRect(ctx, bx, by, bw, bh, 10);
        ctx.fill();

        /* Crisp outer border */
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        if (isDashed) ctx.setLineDash([6, 5]);
        drawRoundRect(ctx, bx, by, bw, bh, 10);
        ctx.stroke();
        ctx.setLineDash([]);

        /* 4 Figma corner resize handles */
        const hs = cw < 768 ? 5 : 6.5;
        const half = hs * 0.5;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        const corners = [
            [bx, by],
            [bx + bw, by],
            [bx, by + bh],
            [bx + bw, by + bh]
        ];
        for (let k = 0; k < 4; k++) {
            ctx.fillRect(corners[k][0] - half, corners[k][1] - half, hs, hs);
            ctx.strokeRect(corners[k][0] - half, corners[k][1] - half, hs, hs);
        }

        /* Dimension or Drop-Zone pill */
        const text = labelText || Math.round(bw) + " × " + Math.round(bh);
        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        const tw = ctx.measureText(text).width;
        const pw = tw + 12;
        const ph = 17;
        const px = bx + bw * 0.5 - pw * 0.5;
        const py = by + bh + 6;
        drawRoundRect(ctx, px, py, pw, ph, 4);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, px + pw * 0.5, py + ph * 0.5 + 0.5);

        ctx.restore();
    }

    function drawDraggedAssetCard(vx, vy, plan, color, ink) {
        const isMob = cw < 768;
        const cardW = isMob ? 74 : 96;
        const cardH = isMob ? 52 : 66;
        const x = vx - cardW * 0.5;
        const y = vy - cardH * 0.5;

        ctx.save();
        ctx.translate(vx, vy);
        ctx.rotate(-0.07);
        ctx.translate(-vx, -vy);

        /* Glass card shadow + frame */
        ctx.shadowColor = "rgba(0,0,0,0.48)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;
        drawRoundRect(ctx, x, y, cardW, cardH, 10);
        ctx.fillStyle = "rgba(18, 23, 58, 0.92)";
        ctx.fill();
        ctx.shadowColor = "transparent";

        /* Draw live miniature image thumbnail if already loaded */
        const img = plan.rect.meta.img;
        if (img && img.complete && img.naturalWidth > 0) {
            ctx.save();
            drawRoundRect(ctx, x + 4, y + 4, cardW - 8, cardH - 22, 6);
            ctx.clip();
            try {
                ctx.drawImage(img, x + 4, y + 4, cardW - 8, cardH - 22);
            } catch (e) {}
            ctx.restore();
        } else {
            /* Crisp stylized image placeholder */
            drawRoundRect(ctx, x + 5, y + 5, cardW - 10, cardH - 24, 6);
            ctx.fillStyle = "rgba(255, 179, 71, 0.16)";
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x + 18, y + 16, 4, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
        }

        /* Border + filename pill */
        drawRoundRect(ctx, x, y, cardW, cardH, 10);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = "#e8eaff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fname = (plan.rect.meta.assetLabel || "image.webp").slice(0, 14);
        ctx.fillText(fname, x + cardW * 0.5, y + cardH - 9);

        /* Green "+" drop badge */
        ctx.beginPath();
        ctx.arc(x + cardW - 2, y + 2, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = "#34d399";
        ctx.fill();
        ctx.fillStyle = "#0a0d22";
        ctx.font = "800 11px sans-serif";
        ctx.fillText("+", x + cardW - 2, y + 2.5);

        ctx.restore();
    }

    function drawTypingCaret(vx, vy, color, now) {
        const blink = Math.floor(now / 260) % 2 === 0;
        ctx.save();
        ctx.globalAlpha = blink ? 0.95 : 0.35;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillRect(vx - 1, vy - 12, 2.5, 22);
        ctx.restore();
    }

    /* ---------- Single 60fps rAF Loop (Pure Canvas + Throttled Typing) ---------- */
    let lastTickTime = 0;

    function stepFrame(now) {
        if (!activeJob) {
            rafId = 0;
            if (ctx) ctx.clearRect(0, 0, cw, ch);
            root.classList.remove("sb-building");
            return;
        }
        if (document.hidden) {
            if (lastTickTime) activeJob.startTime += now - lastTickTime;
            lastTickTime = now;
            rafId = requestAnimationFrame(stepFrame);
            return;
        }
        lastTickTime = now;

        const job = activeJob;
        const elapsed = now - job.startTime;
        const progress = clamp(elapsed / job.duration, 0, 1);
        const scrollX = window.scrollX || 0;
        const scrollY = window.scrollY || 0;

        updateHud(progress);
        ctx.clearRect(0, 0, cw, ch);

        /* 1. Draw Alignment Snap Guides */
        if (guides.until > now) {
            const gAlpha = clamp((guides.until - now) / 280, 0, 1) * 0.65;
            ctx.save();
            ctx.globalAlpha = gAlpha;
            ctx.lineWidth = 1;
            ctx.strokeStyle = "#ffb347";
            ctx.beginPath();
            ctx.moveTo(0, guides.h);
            ctx.lineTo(cw, guides.h);
            ctx.stroke();
            ctx.strokeStyle = "#7c8cff";
            ctx.beginPath();
            ctx.moveTo(guides.v, 0);
            ctx.lineTo(guides.v, ch);
            ctx.stroke();
            ctx.restore();
        }

        /* 2. Draw Expanding Click Ripples */
        for (let r = ripples.length - 1; r >= 0; r--) {
            const rip = ripples[r];
            const rt = (now - rip.t0) / rip.dur;
            if (rt >= 1) {
                ripples.splice(r, 1);
                continue;
            }
            const easedR = easeOutQuart(rt);
            ctx.save();
            ctx.globalAlpha = (1 - rt) * 0.85;
            ctx.strokeStyle = rip.color;
            ctx.lineWidth = 2 * (1 - rt * 0.5);
            ctx.beginPath();
            ctx.arc(rip.x, rip.y, 4 + easedR * 26, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        /* 3. Process & Render All 10-14 Cursors, Boxes, Typing & Image Drags */
        for (let i = 0; i < job.tracks.length; i++) {
            const tr = job.tracks[i];
            const ag = AGENTS[tr.cursorIdx];
            const segs = tr.segs;

            let seg = segs[segs.length - 1];
            let segIdx = segs.length - 1;
            for (let s = 0; s < segs.length; s++) {
                if (elapsed <= segs[s].t1) {
                    seg = segs[s];
                    segIdx = s;
                    break;
                }
            }

            const rawT =
                elapsed <= seg.t0
                    ? 0
                    : clamp((elapsed - seg.t0) / (seg.t1 - seg.t0), 0, 1);
            const eased =
                seg.mode === "drag" || seg.mode === "exit" || seg.mode === "media-drag"
                    ? easeInOutCubic(rawT)
                    : seg.mode === "type"
                      ? easeOutCubic(rawT)
                      : easeOutQuart(rawT);

            const docX = quadBezier(seg.x0, seg.cx, seg.x1, eased);
            const docY = quadBezier(seg.y0, seg.cy, seg.y1, eased);
            const vx = docX - scrollX;
            const vy = docY - scrollY;

            let op = 1;
            if (elapsed < 260) op = clamp(elapsed / 260, 0, 1);
            else if (seg.mode === "exit") op = clamp(1 - rawT * 1.15, 0, 1);

            liveCursorPos[tr.cursorIdx].x = vx;
            liveCursorPos[tr.cursorIdx].y = vy;
            liveCursorPos[tr.cursorIdx].op = op;

            /* Mode-specific visuals */
            if (seg.mode === "drag" && seg.plan && rawT > 0.02 && rawT < 0.99) {
                const plan = seg.plan;
                const r = plan.rect;
                drawWireframeBox(
                    r.x - scrollX,
                    r.y - scrollY,
                    r.w * Math.max(0.05, eased),
                    r.h * Math.max(0.05, eased),
                    ag.color,
                    ag.ink,
                    false
                );
                if (rawT > 0.55 && !plan.drafted) {
                    plan.drafted = true;
                    markTargetDrafting(r.el);
                }
            } else if (seg.mode === "media-drag" && seg.plan && rawT > 0.02 && rawT < 0.99) {
                const plan = seg.plan;
                const r = plan.rect;
                /* Highlight dashed drop zone on the target frame */
                drawWireframeBox(
                    r.x - scrollX,
                    r.y - scrollY,
                    r.w,
                    r.h,
                    ag.color,
                    ag.ink,
                    true,
                    "Drop " + (r.meta.assetLabel || "asset")
                );
                /* Draw the floating image card being dragged by the cursor */
                drawDraggedAssetCard(vx, vy, plan, ag.color, ag.ink);
                if (rawT > 0.78 && !plan.dropped) {
                    plan.dropped = true;
                    const parentCard = r.el.closest && r.el.closest(".project-card.sb-pending");
                    if (parentCard) markTargetBuilt(parentCard, false);
                    r.el.classList.remove("sb-pending");
                    r.el.classList.add("sb-dropping");
                }
            } else if (seg.mode === "type" && seg.plan && rawT > 0.01 && rawT < 0.995) {
                const plan = seg.plan;
                const r = plan.rect;
                if (!plan.typingStarted) {
                    plan.typingStarted = true;
                    const parentCard = r.el.closest && r.el.closest(".project-card.sb-pending");
                    if (parentCard) markTargetBuilt(parentCard, false);
                    r.el.classList.remove("sb-pending", "sb-drafting");
                    r.el.classList.add("sb-built", "sb-typing");
                    if (
                        r.el.classList.contains("reveal-up") ||
                        r.el.classList.contains("reveal-left") ||
                        r.el.classList.contains("reveal-right") ||
                        r.el.classList.contains("reveal-zoom") ||
                        r.el.classList.contains("reveal-pop")
                    ) {
                        r.el.classList.add("visible");
                    }
                    setTypedProgress(r.el, 0.02);
                }
                setTypedProgress(r.el, rawT);
                drawTypingCaret(vx, vy, ag.color, now);
            }

            /* Fire segment completion clicks / locks */
            for (let s = 0; s <= segIdx; s++) {
                const prev = segs[s];
                if (elapsed >= prev.t1 && !tr.fired.has(s)) {
                    tr.fired.add(s);
                    const evX = prev.x1 - scrollX;
                    const evY = prev.y1 - scrollY;

                    if (
                        (prev.mode === "drag" ||
                            prev.mode === "media-drag" ||
                            prev.mode === "type" ||
                            prev.mode === "place") &&
                        prev.plan &&
                        !prev.plan.locked
                    ) {
                        prev.plan.locked = true;
                        markTargetBuilt(prev.plan.rect.el, true);
                        addRipple(evX, evY, ag.color, now);
                        tr.clickUntil = now + 160;
                        if (prev.mode === "drag" || prev.mode === "media-drag") {
                            flashGuides(
                                prev.plan.rect.x - scrollX,
                                prev.plan.rect.y - scrollY,
                                now
                            );
                        }
                    } else if (
                        (prev.mode === "assist" || prev.mode === "polish") &&
                        prev.clickAtEnd
                    ) {
                        addRipple(evX, evY, ag.color, now);
                        tr.clickUntil = now + 140;
                    }
                }
            }

            /* Draw Pre-Rendered Cursor Sprite */
            if (op > 0.02) {
                const sp = cursorSprites[tr.cursorIdx];
                if (sp && sp.canvas) {
                    ctx.save();
                    ctx.globalAlpha = op;
                    ctx.translate(vx, vy);
                    if (tr.clickUntil > now) {
                        ctx.scale(0.84, 0.84);
                        ctx.rotate(-0.08);
                    } else if (seg.mode === "drag" || seg.mode === "media-drag") {
                        ctx.scale(0.95, 0.95);
                        ctx.rotate(-0.1);
                    }
                    ctx.drawImage(sp.canvas, 0, 0, sp.w, sp.h);
                    ctx.restore();
                }
            }
        }

        /* Safety lock check for any passed plans */
        for (let p = 0; p < job.plans.length; p++) {
            if (elapsed >= job.plans[p].lockMs && !job.plans[p].locked) {
                job.plans[p].locked = true;
                markTargetBuilt(job.plans[p].rect.el, false);
            }
        }

        if (elapsed >= job.duration) {
            const doneSec = job.sec;
            activeJob = null;
            rafId = 0;
            ripples.length = 0;
            ctx.clearRect(0, 0, cw, ch);
            liveCursorPos.forEach(p => { p.op = 0; });
            root.classList.remove("sb-building");
            finalizeSection(doneSec);
            finishHud(doneSec.label);
            return;
        }

        rafId = requestAnimationFrame(stepFrame);
    }

    function startSectionBuild(sec) {
        if (!sec || sec.state !== "pending") return;

        if (activeJob && activeJob.sec !== sec) {
            finalizeSection(activeJob.sec);
            activeJob = null;
        }

        ensureCanvas();
        sec.state = "building";
        sec.el.dataset.sbState = "building";

        const job = buildTimeline(sec);
        if (!job) return;

        activeJob = job;
        lastTickTime = performance.now();
        root.classList.add("sb-building");
        showHud(sec.label, job.count);

        sec.safetyTimer = setTimeout(() => {
            if (sec.state !== "built") {
                finalizeSection(sec);
                if (activeJob && activeJob.sec === sec) {
                    activeJob = null;
                    if (ctx) ctx.clearRect(0, 0, cw, ch);
                    root.classList.remove("sb-building");
                    finishHud(sec.label);
                }
            }
        }, job.duration + 900);

        if (!rafId) {
            rafId = requestAnimationFrame(stepFrame);
        }
    }

    /* ---------- Register Page Sections Automatically ---------- */
    function registerSection(id, label, el, selectors, opts) {
        if (!el) return;
        const targets = collectTargets(el, selectors);
        if (!targets.length) return;

        const alreadyBuilt = builtSet.has(secKey(id));
        const sec = {
            id,
            label,
            el,
            targets,
            state: alreadyBuilt ? "built" : "pending",
            isHero: !!(opts && opts.isHero),
            safetyTimer: 0
        };

        targets.forEach((t, idx) => {
            const meta = detectTargetMeta(t);
            t.classList.add("sb-target");
            if (meta.kind === "media") {
                t.classList.add("sb-media");
                t.style.setProperty("--sb-mx", (idx % 2 === 0 ? 40 : -40) + "px");
                t.style.setProperty("--sb-my", "-24px");
                t.style.setProperty("--sb-mr", (idx % 2 === 0 ? -4 : 4) + "deg");
            } else {
                const dx = idx % 3 === 1 ? -12 : idx % 3 === 2 ? 12 : 0;
                t.style.setProperty("--sb-dx", dx + "px");
                t.style.setProperty("--sb-dy", "18px");
            }
            if (alreadyBuilt) {
                markTargetBuilt(t, false);
                t.classList.add("sb-settled");
            } else {
                t.classList.add("sb-pending");
            }
        });

        el.dataset.sbState = sec.state;
        sections.push(sec);
        sectionMap.set(id, sec);
    }

    /* ---------- Post-Build Smooth Scroll Depth Effects (GPU-only) ---------- */
    function initPostBuildScrollFX() {
        const depthEls = [
            ...document.querySelectorAll(
                ".section-title, .about-stats, .skills-container, .fs-flow, .card"
            )
        ];
        if (!depthEls.length) return;

        let ticking = false;
        const updateDepth = () => {
            ticking = false;
            if (
                root.classList.contains("low-fx") ||
                root.classList.contains("sb-building")
            ) {
                return;
            }
            const vh = window.innerHeight || 800;
            for (let i = 0; i < depthEls.length; i++) {
                const el = depthEls[i];
                if (
                    !el.classList.contains("sb-built") &&
                    !el.closest('[data-sb-state="built"]')
                ) {
                    continue;
                }
                const r = el.getBoundingClientRect();
                if (r.bottom < -100 || r.top > vh + 100) continue;
                const centerNorm = (r.top + r.height * 0.5) / vh - 0.5;
                const shift = clamp(centerNorm * -12, -9, 9);
                el.style.translate = "0 " + shift.toFixed(1) + "px";
            }
        };

        window.addEventListener(
            "scroll",
            () => {
                if (ticking) return;
                ticking = true;
                requestAnimationFrame(updateDepth);
            },
            { passive: true }
        );
    }

    /* ---------- Fast-Scroll Fail-Safe ---------- */
    function checkPassedSections() {
        for (let i = 0; i < sections.length; i++) {
            const sec = sections[i];
            if (sec.state !== "pending" || sec.isHero) continue;
            const r = sec.el.getBoundingClientRect();
            if (r.bottom <= 4) {
                finalizeSection(sec);
            }
        }
    }

    /* ---------- Bootstrap ---------- */
    function init() {
        root.classList.add("sb-enabled");

        const isHome = !!document.getElementById("hero");
        const isContact = !!document.getElementById("glowForm");
        const isMobile = window.innerWidth <= 768;

        if (isHome) {
            const navTargets = isMobile
                ? ["@#nav .logo", "@#menuToggle"]
                : ["@#nav .logo", "@#navLinks li"];

            registerSection(
                "hero",
                "Hero",
                document.getElementById("hero"),
                navTargets.concat([".hero-stagger > *", ".hero-stage"]),
                { isHero: true }
            );
            registerSection(
                "about",
                "About Me",
                document.getElementById("about"),
                [
                    ".section-title",
                    ".about-divider",
                    ".code-card",
                    ".about-text",
                    ".about-stats .stat"
                ]
            );
            registerSection(
                "skills",
                "Skills",
                document.getElementById("skills"),
                [".section-title", ".section-sub", ".skill-card"]
            );
            registerSection(
                "fullstack",
                "Full-Stack",
                document.getElementById("fullstack"),
                [
                    ".section-title",
                    ".section-sub",
                    ".fs-flow",
                    ".project-card",
                    ".project-card .phone",
                    ".project-card h3"
                ]
            );
            registerSection(
                "collaborations",
                "Collaborations",
                document.getElementById("collaborations"),
                [
                    ".section-title",
                    ".section-sub",
                    ".project-card",
                    ".project-card .phone",
                    ".project-card h3"
                ]
            );
            registerSection(
                "projects",
                "My Projects",
                document.getElementById("projects"),
                [
                    ".section-title",
                    ".section-sub",
                    ".project-card",
                    ".project-card .phone",
                    ".project-card h3"
                ]
            );
            registerSection(
                "footer",
                "Footer",
                document.querySelector("footer"),
                ["p", ".social-links"]
            );
        } else if (isContact) {
            const mobileLayout = window.innerWidth < 820;
            if (mobileLayout) {
                registerSection(
                    "contact-intro",
                    "Contact Intro",
                    document.querySelector(".shell"),
                    [
                        ".top",
                        "aside .eyebrow",
                        "aside h1",
                        "aside .lead",
                        "aside .info > li",
                        "aside .steps > li"
                    ],
                    { isHero: true }
                );
                registerSection(
                    "contact-form",
                    "Contact Form",
                    document.getElementById("card"),
                    [
                        ".card-head",
                        ".meter",
                        "form > .field",
                        "form > .chips",
                        "form > .btn-wrap",
                        ".powered"
                    ]
                );
            } else {
                registerSection(
                    "contact-all",
                    "Contact Page",
                    document.querySelector(".shell"),
                    [
                        ".top",
                        "aside .eyebrow",
                        "aside h1",
                        "aside .lead",
                        "aside .info > li",
                        "aside .steps > li",
                        ".card-head",
                        ".meter",
                        "form > .field",
                        "form > .chips",
                        "form > .btn-wrap",
                        ".powered"
                    ],
                    { isHero: true }
                );
            }
        }

        if ("IntersectionObserver" in window) {
            const io = new IntersectionObserver(
                entries => {
                    entries.forEach(en => {
                        if (!en.isIntersecting) return;
                        const id = en.target.dataset.sbId;
                        const sec = sectionMap.get(id);
                        if (sec && sec.state === "pending") {
                            io.unobserve(en.target);
                            startSectionBuild(sec);
                        }
                    });
                },
                { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
            );

            sections.forEach(sec => {
                if (sec.isHero || sec.state === "built") return;
                sec.el.dataset.sbId = sec.id;
                io.observe(sec.el);
            });
        } else {
            sections.forEach(finalizeSection);
        }

        let passTick = false;
        window.addEventListener(
            "scroll",
            () => {
                if (passTick) return;
                passTick = true;
                requestAnimationFrame(() => {
                    checkPassedSections();
                    passTick = false;
                });
            },
            { passive: true }
        );

        initPostBuildScrollFX();

        if (isContact) {
            setTimeout(startHero, 180);
        } else if (heroWaiting || root.classList.contains("ready")) {
            startHero();
        }
    }

    function startHero() {
        if (heroStarted) return;
        const heroSec = sections.find(s => s.isHero);
        if (!heroSec) {
            heroWaiting = true;
            return;
        }
        heroStarted = true;
        if (heroSec.state === "pending") {
            startSectionBuild(heroSec);
        }
    }

    window.SelfBuilder = {
        enabled: true,
        startHero,
        isBuilt: id => builtSet.has(secKey(id)),
        _getSections: () => sections
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
