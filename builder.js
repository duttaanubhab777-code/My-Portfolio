/* ============================================================
   Self-Building Portfolio Engine (v1.0)
   10-14 multiplayer cursors construct each section live on first
   visit (~5.7s-6.1s per section), then lock permanently so
   re-scrolling only runs smooth GPU scroll effects.
   Zero layout thrashing in rAF, pooled DOM nodes, mobile + desktop.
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

    const STORAGE_KEY = "sb_built_sections_v1";
    const PAGE_KEY =
        (location.pathname.split("/").pop() || "index.html").toLowerCase();

    /* Clear built cache on explicit page reload so refresh always replays the show */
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

    /* ---------- Agent Cursor Roster (14 desktop / 11 mobile / 10 low-fx) ---------- */
    const AGENTS = [
        { name: "Layout", color: "#ff7a3d", ink: "#0a0d22" },
        { name: "Type",   color: "#ffb347", ink: "#0a0d22" },
        { name: "Grid",   color: "#7c8cff", ink: "#ffffff" },
        { name: "Motion", color: "#ff5a4f", ink: "#ffffff" },
        { name: "UI",     color: "#38bdf8", ink: "#0a0d22" },
        { name: "Style",  color: "#34d399", ink: "#0a0d22" },
        { name: "DOM",    color: "#f472b6", ink: "#0a0d22" },
        { name: "Assets", color: "#a78bfa", ink: "#0a0d22" },
        { name: "FX",     color: "#fbbf24", ink: "#0a0d22" },
        { name: "Align",  color: "#fb7185", ink: "#0a0d22" },
        { name: "Canvas", color: "#2dd4bf", ink: "#0a0d22" },
        { name: "Card",   color: "#ff9254", ink: "#0a0d22" },
        { name: "Nav",    color: "#60a5fa", ink: "#0a0d22" },
        { name: "Shader", color: "#c084fc", ink: "#0a0d22" }
    ];

    const CURSOR_SVG =
        '<svg viewBox="0 0 20 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M2.2 1.8L17.4 12.1L10.3 13.4L7.1 20.6L2.2 1.8Z" ' +
        'fill="var(--sb-c)" stroke="#0a0d22" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M2.2 1.8L17.4 12.1L10.3 13.4L7.1 20.6L2.2 1.8Z" ' +
        'fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="0.6" stroke-linejoin="round"/>' +
        "</svg>";

    /* ---------- Easing Helpers ---------- */
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const easeInOutCubic = t =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const easeOutQuart = t => 1 - Math.pow(1 - t, 4);
    const quadBezier = (p0, p1, p2, t) => {
        const u = 1 - t;
        return u * u * p0 + 2 * u * t * p1 + t * t * p2;
    };

    /* ---------- Pooled Stage DOM (created once, zero runtime allocation) ---------- */
    let stage = null;
    let cursorPool = [];
    let boxPool = [];
    let ripPool = [];
    let ripIdx = 0;
    let guideH = null;
    let guideV = null;
    let guideTimer = 0;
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

    function createStage() {
        if (stage) return;
        stage = document.createElement("div");
        stage.id = "sb-stage";
        stage.setAttribute("aria-hidden", "true");

        /* Alignment guides */
        guideH = document.createElement("div");
        guideH.className = "sb-guide h";
        guideV = document.createElement("div");
        guideV.className = "sb-guide v";
        stage.appendChild(guideH);
        stage.appendChild(guideV);

        /* 6 reusable Figma-style wireframe boxes */
        for (let i = 0; i < 6; i++) {
            const box = document.createElement("div");
            box.className = "sb-box";
            box.innerHTML =
                '<i class="sb-h tl"></i><i class="sb-h tr"></i>' +
                '<i class="sb-h bl"></i><i class="sb-h br"></i>' +
                '<span class="sb-dim"></span>';
            stage.appendChild(box);
            boxPool.push({
                el: box,
                dim: box.querySelector(".sb-dim"),
                active: false
            });
        }

        /* 10 reusable click ripples */
        for (let i = 0; i < 10; i++) {
            const r = document.createElement("div");
            r.className = "sb-rip";
            stage.appendChild(r);
            ripPool.push(r);
        }

        /* 14 pre-allocated multiplayer cursors */
        for (let i = 0; i < AGENTS.length; i++) {
            const ag = AGENTS[i];
            const el = document.createElement("div");
            el.className = "sb-cur";
            el.style.setProperty("--sb-c", ag.color);
            el.style.setProperty("--sb-ink", ag.ink);
            el.innerHTML =
                '<div class="sb-cur-inner">' +
                CURSOR_SVG +
                '<span class="sb-tag">' +
                ag.name +
                "</span></div>";
            stage.appendChild(el);
            cursorPool.push({
                el: el,
                agent: ag,
                x: -120,
                y: -120,
                opacity: 0,
                clicking: false,
                dragging: false
            });
        }

        /* Minimal Live Build HUD */
        hud = document.createElement("div");
        hud.className = "sb-hud";
        hud.setAttribute("aria-hidden", "true");
        hud.innerHTML =
            '<span class="sb-hud-dot"></span>' +
            '<span class="sb-hud-text">Building...</span>' +
            '<span class="sb-hud-bar"><i></i></span>';
        hudText = hud.querySelector(".sb-hud-text");
        hudBar = hud.querySelector(".sb-hud-bar i");

        document.body.appendChild(stage);
        document.body.appendChild(hud);
    }

    function spawnRipple(vx, vy, color) {
        if (!ripPool.length) return;
        const r = ripPool[ripIdx];
        ripIdx = (ripIdx + 1) % ripPool.length;
        r.style.setProperty("--sb-c", color);
        r.style.setProperty("--rx", vx.toFixed(1) + "px");
        r.style.setProperty("--ry", vy.toFixed(1) + "px");
        r.classList.remove("pop");
        void r.offsetWidth;
        r.classList.add("pop");
    }

    function flashGuides(vx, vy) {
        if (!guideH || !guideV || root.classList.contains("low-fx")) return;
        guideH.style.transform = "translate3d(0," + vy.toFixed(1) + "px,0)";
        guideV.style.transform = "translate3d(" + vx.toFixed(1) + "px,0,0)";
        guideH.classList.add("on");
        guideV.classList.add("on");
        clearTimeout(guideTimer);
        guideTimer = setTimeout(() => {
            guideH.classList.remove("on");
            guideV.classList.remove("on");
        }, 280);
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
        hudBar.style.transform = "scaleX(" + clamp(progress, 0.02, 1).toFixed(3) + ")";
    }

    function finishHud(label) {
        if (!hud) return;
        hud.classList.add("done");
        hudText.textContent = label + " built";
        hudBar.style.transform = "scaleX(1)";
        clearTimeout(hudHideTimer);
        hudHideTimer = setTimeout(() => {
            hud.classList.remove("show");
        }, 950);
    }

    function hideAllBoxes() {
        for (let i = 0; i < boxPool.length; i++) {
            boxPool[i].el.style.opacity = "0";
            boxPool[i].active = false;
        }
    }

    function hideAllCursors() {
        for (let i = 0; i < cursorPool.length; i++) {
            const c = cursorPool[i];
            c.opacity = 0;
            c.el.style.opacity = "0";
            c.el.classList.remove("clicking", "dragging");
            c.clicking = false;
            c.dragging = false;
        }
    }

    /* ---------- Section State ---------- */
    const sections = [];
    const sectionMap = new Map();
    let activeJob = null;
    let rafId = 0;
    let heroStarted = false;
    let heroWaiting = false;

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
        if (!el || el.classList.contains("sb-built")) return;
        el.classList.remove("sb-pending", "sb-drafting");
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
            setTimeout(() => el.classList.remove("sb-lock-flash"), 680);
        }

        /* Release lock-in transition after it settles so hover/3D tilt stays instant */
        setTimeout(() => el.classList.add("sb-settled"), 740);

        /* Notify listeners (skill ring & stat countUp) on exact cursor lock */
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

    /* ---------- Measure targets once (single read pass, zero reflow inside rAF) ---------- */
    function measureTargets(targets) {
        const sx = window.scrollX || 0;
        const sy = window.scrollY || 0;
        const vw = window.innerWidth;
        const rects = [];

        for (let i = 0; i < targets.length; i++) {
            const el = targets[i];
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) continue;
            const isPending = el.classList.contains("sb-pending");
            const sc = isPending ? 0.94 : 1;
            const dy = isPending ? 22 : 0;
            const w = Math.max(24, r.width / sc);
            const h = Math.max(18, r.height / sc);
            const cx = r.left + r.width * 0.5 + sx;
            const cy = r.top + r.height * 0.5 + sy - dy;
            if (cx + w * 0.5 < -40 || cx - w * 0.5 > vw + sx + 40) continue;
            rects.push({
                el: el,
                x: cx - w * 0.5,
                y: cy - h * 0.5,
                w: w,
                h: h,
                cx: cx,
                cy: cy
            });
        }
        return rects;
    }

    /* ---------- Smooth viewport-edge entry/exit points ---------- */
    function edgePoint(index, scrollY) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const side = index % 4;
        const frac = ((index * 0.6180339) % 1) * 0.8 + 0.1;
        if (side === 0) return { x: -48, y: scrollY + vh * frac };
        if (side === 1) return { x: vw + 48, y: scrollY + vh * frac };
        if (side === 2) return { x: vw * frac, y: scrollY - 48 };
        return { x: vw * frac, y: scrollY + vh + 48 };
    }

    /* ---------- Build Realistic 5.7s - 6.1s Multi-Cursor Choreography ---------- */
    function buildTimeline(sec) {
        const count = getCursorCount();
        const rects = measureTargets(sec.targets);
        if (!rects.length) {
            finalizeSection(sec);
            return null;
        }

        const sy = window.scrollY || 0;
        const totalDuration = sec.id === "hero" ? 6100 : 5700;
        const buildEnd = totalDuration - 1050;
        const nTargets = rects.length;

        const targetPlans = rects.map((r, idx) => {
            const frac = nTargets > 1 ? idx / (nTargets - 1) : 0;
            const startMs = 360 + frac * (buildEnd - 1250);
            const isMajor = r.w >= 150 && r.h >= 42;
            const dragDur = isMajor ? 720 + (idx % 3) * 90 : 420 + (idx % 3) * 60;
            const lockMs = Math.min(startMs + dragDur, buildEnd);
            return {
                rect: r,
                idx: idx,
                isMajor: isMajor,
                startMs: startMs,
                lockMs: lockMs,
                boxSlot: isMajor ? idx % boxPool.length : -1,
                leadCursor: idx % count,
                drafted: false,
                locked: false
            };
        });

        const tracks = [];
        for (let c = 0; c < count; c++) {
            const poolItem = cursorPool[c];
            const entry = edgePoint(c, sy);
            const startPos =
                poolItem.opacity > 0.25
                    ? { x: poolItem.x, y: poolItem.y + sy }
                    : entry;

            const segs = [];
            let curX = startPos.x;
            let curY = startPos.y;
            let curT = 0;

            const pushMove = (toX, toY, t0, t1, meta) => {
                const dx = toX - curX;
                const dy = toY - curY;
                const dist = Math.hypot(dx, dy) || 1;
                const bend = (c % 2 === 0 ? 1 : -1) * Math.min(90, dist * 0.24);
                const mx = (curX + toX) * 0.5 - (dy / dist) * bend;
                const my = (curY + toY) * 0.5 + (dx / dist) * bend;
                const endT = Math.max(t0 + 60, t1);
                segs.push(
                    Object.assign(
                        {
                            t0: t0,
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
                    if (plan.isMajor) {
                        pushMove(r.x, r.y, curT, arriveT, { mode: "move" });
                        pushMove(r.x + r.w, r.y + r.h, arriveT, plan.lockMs, {
                            mode: "drag",
                            plan: plan
                        });
                    } else {
                        pushMove(r.cx, r.cy, curT, plan.lockMs, {
                            mode: "place",
                            plan: plan
                        });
                    }
                });
            } else {
                const hops = 3;
                for (let h = 0; h < hops; h++) {
                    const pick = rects[(c * 3 + h * 2) % nTargets];
                    const t0 = curT + (h === 0 ? 80 + (c % 5) * 90 : 120);
                    const t1 = Math.min(
                        buildEnd - 100,
                        t0 + 950 + ((c + h) % 3) * 260
                    );
                    if (t1 <= t0 + 120) break;
                    const ox =
                        pick.x +
                        pick.w * (0.15 + ((c * 17 + h * 31) % 70) / 100);
                    const oy =
                        pick.y +
                        pick.h * (0.2 + ((c * 23 + h * 19) % 60) / 100);
                    pushMove(ox, oy, t0, t1, {
                        mode: "assist",
                        clickAtEnd: h < 2
                    });
                }
            }

            /* Final QA Polish Pass */
            const qaTarget = rects[(c * 5 + 1) % nTargets];
            const qaT0 = Math.max(curT + 80, buildEnd - 120 + (c % 4) * 70);
            const qaT1 = Math.min(totalDuration - 520, qaT0 + 520);
            if (qaT1 > qaT0 + 100 && qaTarget) {
                const qx = qaTarget.x + qaTarget.w * (c % 2 === 0 ? 0.85 : 0.15);
                const qy = qaTarget.y + qaTarget.h * 0.5;
                pushMove(qx, qy, qaT0, qaT1, {
                    mode: "polish",
                    clickAtEnd: c % 3 === 0
                });
            }

            /* Graceful Exit off viewport edge */
            const exit = edgePoint(c + 2, sy);
            const exitT0 = Math.max(curT + 60, totalDuration - 680 + (c % 4) * 60);
            pushMove(exit.x, exit.y, exitT0, totalDuration, { mode: "exit" });

            tracks.push({
                cursorIdx: c,
                segs: segs,
                fired: new Set()
            });
        }

        return {
            sec: sec,
            count: count,
            startTime: performance.now(),
            duration: totalDuration,
            plans: targetPlans,
            tracks: tracks
        };
    }

    /* ---------- Single rAF Animation Loop (Zero Layout Reads) ---------- */
    let lastTickTime = 0;

    function stepFrame(now) {
        if (!activeJob) {
            rafId = 0;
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

        const boxUsed = new Uint8Array(boxPool.length);

        for (let i = 0; i < job.tracks.length; i++) {
            const tr = job.tracks[i];
            const cur = cursorPool[tr.cursorIdx];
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
                seg.mode === "drag" || seg.mode === "exit"
                    ? easeInOutCubic(rawT)
                    : easeOutQuart(rawT);

            const docX = quadBezier(seg.x0, seg.cx, seg.x1, eased);
            const docY = quadBezier(seg.y0, seg.cy, seg.y1, eased);
            const vx = docX - scrollX;
            const vy = docY - scrollY;

            let op = 1;
            if (elapsed < 280) op = clamp(elapsed / 280, 0, 1);
            else if (seg.mode === "exit") op = clamp(1 - rawT * 1.15, 0, 1);

            cur.x = vx;
            cur.y = vy;
            cur.opacity = op;
            cur.el.style.transform =
                "translate3d(" + vx.toFixed(1) + "px," + vy.toFixed(1) + "px,0)";
            cur.el.style.opacity = op.toFixed(2);

            const isDragging = seg.mode === "drag" && rawT > 0 && rawT < 1;
            if (cur.dragging !== isDragging) {
                cur.dragging = isDragging;
                cur.el.classList.toggle("dragging", isDragging);
            }

            if (seg.mode === "drag" && seg.plan && seg.plan.boxSlot >= 0) {
                const plan = seg.plan;
                const slot = plan.boxSlot;
                const b = boxPool[slot];
                const r = plan.rect;

                if (rawT > 0.02 && rawT < 0.99) {
                    boxUsed[slot] = 1;
                    const scaleX = Math.max(0.05, eased);
                    const scaleY = Math.max(0.05, eased);
                    const bx = r.x - scrollX;
                    const by = r.y - scrollY;
                    b.el.style.setProperty("--sb-c", cur.agent.color);
                    b.el.style.setProperty("--sb-ink", cur.agent.ink);
                    b.el.style.width = r.w.toFixed(0) + "px";
                    b.el.style.height = r.h.toFixed(0) + "px";
                    b.el.style.transform =
                        "translate3d(" +
                        bx.toFixed(1) +
                        "px," +
                        by.toFixed(1) +
                        "px,0) scale(" +
                        scaleX.toFixed(3) +
                        "," +
                        scaleY.toFixed(3) +
                        ")";
                    b.el.style.opacity = "1";
                    b.dim.textContent =
                        Math.round(r.w * scaleX) +
                        " × " +
                        Math.round(r.h * scaleY);
                    b.active = true;

                    if (rawT > 0.55 && !plan.drafted) {
                        plan.drafted = true;
                        markTargetDrafting(plan.rect.el);
                    }
                }
            }

            for (let s = 0; s <= segIdx; s++) {
                const prev = segs[s];
                if (elapsed >= prev.t1 && !tr.fired.has(s)) {
                    tr.fired.add(s);
                    const evX = prev.x1 - scrollX;
                    const evY = prev.y1 - scrollY;

                    if (
                        (prev.mode === "drag" || prev.mode === "place") &&
                        prev.plan &&
                        !prev.plan.locked
                    ) {
                        prev.plan.locked = true;
                        markTargetBuilt(prev.plan.rect.el, true);
                        spawnRipple(evX, evY, cur.agent.color);
                        if (prev.plan.isMajor) {
                            flashGuides(
                                prev.plan.rect.x - scrollX,
                                prev.plan.rect.y - scrollY
                            );
                        }
                        cur.el.classList.add("clicking");
                        setTimeout(() => cur.el.classList.remove("clicking"), 170);
                    } else if (
                        (prev.mode === "assist" || prev.mode === "polish") &&
                        prev.clickAtEnd
                    ) {
                        spawnRipple(evX, evY, cur.agent.color);
                        cur.el.classList.add("clicking");
                        setTimeout(() => cur.el.classList.remove("clicking"), 150);
                    }
                }
            }
        }

        for (let i = 0; i < boxPool.length; i++) {
            if (!boxUsed[i] && boxPool[i].active) {
                boxPool[i].el.style.opacity = "0";
                boxPool[i].active = false;
            }
        }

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
            hideAllBoxes();
            hideAllCursors();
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
            hideAllBoxes();
            activeJob = null;
        }

        createStage();
        sec.state = "building";
        sec.el.dataset.sbState = "building";

        const job = buildTimeline(sec);
        if (!job) return;

        activeJob = job;
        lastTickTime = performance.now();
        showHud(sec.label, job.count);

        sec.safetyTimer = setTimeout(() => {
            if (sec.state !== "built") {
                finalizeSection(sec);
                if (activeJob && activeJob.sec === sec) {
                    activeJob = null;
                    hideAllBoxes();
                    hideAllCursors();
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
            id: id,
            label: label,
            el: el,
            targets: targets,
            state: alreadyBuilt ? "built" : "pending",
            isHero: !!(opts && opts.isHero),
            safetyTimer: 0
        };

        targets.forEach((t, idx) => {
            t.classList.add("sb-target");
            const dx = idx % 3 === 1 ? -14 : idx % 3 === 2 ? 14 : 0;
            t.style.setProperty("--sb-dx", dx + "px");
            t.style.setProperty("--sb-dy", "22px");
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
            if (root.classList.contains("low-fx")) return;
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
                const shift = clamp(centerNorm * -14, -10, 10);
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

    /* ---------- Bootstrap on DOMContentLoaded ---------- */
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
                [".section-title", ".section-sub", ".fs-flow", ".project-card"]
            );
            registerSection(
                "collaborations",
                "Collaborations",
                document.getElementById("collaborations"),
                [".section-title", ".section-sub", ".project-card"]
            );
            registerSection(
                "projects",
                "My Projects",
                document.getElementById("projects"),
                [".section-title", ".section-sub", ".project-card"]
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
        startHero: startHero,
        isBuilt: id => builtSet.has(secKey(id)),
        _getSections: () => sections
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
