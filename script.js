/* ============================================================
   My Portfolio — animation & interaction script (performance build)
   নিয়ম: scroll/mouse হ্যান্ডলার rAF দিয়ে throttled, ভারী অ্যানিমেশন
   (particles) স্ক্রিনের বাইরে গেলে বা ট্যাব লুকালে বন্ধ হয়ে যায়।
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {
    const $ = id => document.getElementById(id);
    const isTouch = window.matchMedia("(hover: none)").matches;
    const hero = $("hero");
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;
    const saveData = navigator.connection && navigator.connection.saveData;

    /* ---------- "ready" সিগন্যাল: পর্দা খুলতে শুরু করলে hero ঢোকা/টাইপিং শুরু ---------- */
    const root = document.documentElement;
    const readyCbs = [];
    function fireReady() {
        if (root.classList.contains("ready")) return;
        root.classList.add("ready");
        readyCbs.splice(0).forEach(fn => fn());
        if (window.SelfBuilder && typeof window.SelfBuilder.startHero === "function") {
            window.SelfBuilder.startHero();
        }
    }
    const onReady = fn =>
        root.classList.contains("ready") ? fn() : readyCbs.push(fn);

    /* ---------- Preloader ---------- */
    const preloader = $("preloader");
    const loaderPct = $("loaderPct");
    let pct = 0;
    const pctTimer = setInterval(() => {
        pct = Math.min(pct + Math.random() * 14, 97);
        if (loaderPct) loaderPct.textContent = Math.floor(pct) + "%";
    }, 120);
    let loadingDone = false;
    function finishLoading() {
        if (loadingDone) return;
        loadingDone = true;
        clearInterval(pctTimer);
        if (loaderPct) loaderPct.textContent = "100%";
        setTimeout(() => preloader && preloader.classList.add("done"), 400);
        setTimeout(fireReady, 700);
        setTimeout(() => preloader && preloader.remove(), 1700);
    }
    window.addEventListener("load", finishLoading);
    setTimeout(finishLoading, 2500);

    /* ---------- Scroll: progress bar + back-to-top (এক handler, rAF throttled) ---------- */
    const progressBar = $("scroll-progress");
    const backToTop = $("backToTop");
    let docH = 0;
    let ticking = false;
    const scrollHooks = []; /* নিচের Motion pack এখানে নিজের scroll কাজ জুড়ে দেয় (একই rAF) */
    const measure = () => {
        docH = document.documentElement.scrollHeight - window.innerHeight;
    };
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY;
            if (progressBar)
                progressBar.style.transform =
                    "scaleX(" + (docH > 0 ? Math.min(y / docH, 1) : 0) + ")";
            if (backToTop) {
                backToTop.classList.toggle("show", y > 500);
                backToTop.style.setProperty(
                    "--p",
                    (docH > 0 ? Math.min((y / docH) * 100, 100) : 0).toFixed(0)
                );
            }
            for (const hook of scrollHooks) hook(y);
            ticking = false;
        });
    }
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
        measure();
        onScroll();
    });
    window.addEventListener("load", () => {
        measure();
        onScroll();
    });
    if ("ResizeObserver" in window) {
        let roT;
        new ResizeObserver(() => {
            clearTimeout(roT);
            roT = setTimeout(() => {
                measure();
                onScroll();
            }, 200);
        }).observe(document.body);
    }
    onScroll();
    if (backToTop)
        backToTop.addEventListener("click", () =>
            window.scrollTo({ top: 0, behavior: "smooth" })
        );

    /* ---------- Mobile nav toggle ---------- */
    const menuToggle = $("menuToggle");
    const navLinks = $("navLinks");
    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", () => {
            menuToggle.classList.toggle("open");
            navLinks.classList.toggle("open");
        });
        navLinks.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                menuToggle.classList.remove("open");
                navLinks.classList.remove("open");
            });
        });
    }

    /* ---------- Nav: বর্তমান section হাইলাইট ---------- */
    const navAnchors = [...document.querySelectorAll('#navLinks a[href^="#"]')];
    if (navAnchors.length) {
        const secObs = new IntersectionObserver(
            entries => {
                entries.forEach(en => {
                    if (!en.isIntersecting) return;
                    navAnchors.forEach(a =>
                        a.classList.toggle(
                            "active",
                            a.getAttribute("href") === "#" + en.target.id
                        )
                    );
                });
            },
            { rootMargin: "-45% 0px -50% 0px" }
        );
        navAnchors.forEach(a => {
            const sec = document.querySelector(a.getAttribute("href"));
            if (sec) secObs.observe(sec);
        });
    }

    /* ---------- Cursor glow (desktop only, rAF throttled) ---------- */
    const cursorGlow = $("cursorGlow");
    if (!isTouch && cursorGlow) {
        let mx = 0,
            my = 0,
            raf = 0;
        window.addEventListener(
            "mousemove",
            e => {
                mx = e.clientX;
                my = e.clientY;
                cursorGlow.classList.add("active");
                if (raf) return;
                raf = requestAnimationFrame(() => {
                    cursorGlow.style.transform =
                        "translate(" +
                        mx +
                        "px," +
                        my +
                        "px) translate(-50%,-50%)";
                    raf = 0;
                });
            },
            { passive: true }
        );
    }

    /* ---------- About: developer.js কোড কার্ড ----------
     লাইনগুলো এই ডাটা থেকে JS বানায়, তাই index.html ফরম্যাট/Prettier করলেও
     কার্ড আর ভাঙবে না। কিছু বদলাতে চাইলে শুধু নিচের ME অবজেক্ট এডিট করো। */
    const ME = {
        role: "Full-Stack Developer",
        frontend: ["HTML", "CSS", "JavaScript", "React"],
        backend: ["Node.js", "Express", "MongoDB"],
        builtSolo: "Email Sender",
        teamsUpWith: "Arnab Adhikari",
        motto: "Learn by building",
        openToCollab: true
    };
    const codeBody = document.querySelector(".cc-body");
    if (codeBody) {
        const tok = (cls, text) => {
            const e = document.createElement("span");
            if (cls) e.className = cls;
            e.textContent = text;
            return e;
        };
        const val = v => {
            const f = document.createDocumentFragment();
            if (Array.isArray(v)) {
                f.append("[");
                v.forEach((x, i) => {
                    if (i) f.append(", ");
                    f.append(tok("s", '"' + x + '"'));
                });
                f.append("]");
            } else if (typeof v === "boolean") f.append(tok("b", String(v)));
            else f.append(tok("s", '"' + v + '"'));
            return f;
        };
        const ln = (ind, i, ...parts) => {
            const l = tok("ln", "");
            l.style.setProperty("--ind", ind);
            l.style.setProperty("--i", i);
            l.append(...parts);
            return l;
        };
        const keys = Object.keys(ME);
        const lines = [
            ln(0, 0, tok("k", "const"), " ", tok("v", "me"), " = {")
        ];
        keys.forEach((k, n) =>
            lines.push(
                ln(
                    1,
                    n + 1,
                    tok("p", k),
                    ": ",
                    val(ME[k]),
                    n === keys.length - 1 ? "" : ","
                )
            )
        );
        lines.push(ln(0, keys.length + 1, "};"));
        codeBody.replaceChildren(...lines);
    }

    /* ---------- Off-screen অ্যানিমেশন pause ----------
     যে section স্ক্রিনে নেই তার infinite অ্যানিমেশন থেমে থাকে (CSS: .anim-gate) */
    const gateObs = new IntersectionObserver(
        entries => {
            entries.forEach(en =>
                en.target.classList.toggle("in-view", en.isIntersecting)
            );
        },
        { rootMargin: "80px 0px" }
    );
    document
        .querySelectorAll(
            "#hero, .marquee, .section-title, .about-divider, .fs-flow, .code-card, .fs-deco, .skill-card, .stat, .project-card.featured"
        )
        .forEach(el => {
            el.classList.add("anim-gate");
            gateObs.observe(el);
        });

    /* ---------- Scroll reveal ---------- */
    const revealObserver = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    revealObserver.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.12 }
    );
    document
        .querySelectorAll(
            ".reveal-up, .reveal-left, .reveal-right, .reveal-zoom, .reveal-pop"
        )
        .forEach(el => {
            if (!el.classList.contains("sb-target")) {
                revealObserver.observe(el);
            }
        });

    /* ---------- Count-up helper (rAF, ease-out) ---------- */
    function countUp(target, duration, onUpdate) {
        const t0 = performance.now();
        (function step(now) {
            const k = Math.min((now - t0) / duration, 1);
            onUpdate(Math.round(target * (1 - Math.pow(1 - k, 3))));
            if (k < 1) requestAnimationFrame(step);
        })(t0);
    }

    /* ---------- Skill rings ---------- */
    document.querySelectorAll(".ring").forEach(ring => {
        const target =
            parseInt(getComputedStyle(ring).getPropertyValue("--pct")) ||
            parseInt(ring.style.getPropertyValue("--pct")) ||
            0;
        const label = ring.querySelector("span");
        ring.style.setProperty("--pct", 0);
        let ringDone = false;
        const runRing = () => {
            if (ringDone) return;
            ringDone = true;
            countUp(target, 1100, v => {
                ring.style.setProperty("--pct", v);
                if (label) label.textContent = v + "%";
            });
        };
        const parentCard = ring.closest(".sb-target");
        if (parentCard && !parentCard.classList.contains("sb-built")) {
            parentCard.addEventListener("sb:built", runRing, { once: true });
        } else {
            const ringObserver = new IntersectionObserver(
                entries => {
                    entries.forEach(entry => {
                        if (!entry.isIntersecting) return;
                        ringObserver.unobserve(entry.target);
                        runRing();
                    });
                },
                { threshold: 0.4 }
            );
            ringObserver.observe(ring);
        }
    });

    /* ---------- About stats (PROJECTS ডাটা থেকে অটো হিসাব) ---------- */
    if (typeof PROJECTS !== "undefined") {
        const vals = {
            projects: PROJECTS.length,
            team: PROJECTS.filter(p => p.team).length,
            tech: new Set(PROJECTS.flatMap(p => p.tech)).size
        };
        document.querySelectorAll("[data-stat]").forEach(el => {
            el.dataset.count = vals[el.dataset.stat] || 0;
        });
    }
    const statObserver = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                statObserver.unobserve(entry.target);
                const el = entry.target;
                countUp(parseInt(el.dataset.count) || 0, 1200, v => {
                    el.textContent = v;
                });
            });
        },
        { threshold: 0.6 }
    );
    document.querySelectorAll("[data-stat]").forEach(el => {
        const statCard = el.closest(".sb-target");
        if (statCard && !statCard.classList.contains("sb-built")) {
            statCard.addEventListener(
                "sb:built",
                () => {
                    countUp(parseInt(el.dataset.count) || 0, 1200, v => {
                        el.textContent = v;
                    });
                },
                { once: true }
            );
        } else {
            statObserver.observe(el);
        }
    });

    /* ---------- Hero word scramble ---------- */
    const scrambleEl = $("scrambleWord");
    if (scrambleEl && !reduceMotion) {
        const finalText = scrambleEl.textContent;
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%&*";
        const totalFrames = finalText.length * 3;
        let frame = 0;
        function scrambleFrame() {
            const revealed = Math.floor(
                (frame / totalFrames) * finalText.length
            );
            let out = "";
            for (let i = 0; i < finalText.length; i++) {
                out +=
                    i < revealed
                        ? finalText[i]
                        : chars[Math.floor(Math.random() * chars.length)];
            }
            scrambleEl.textContent = out;
            if (++frame <= totalFrames) requestAnimationFrame(scrambleFrame);
            else scrambleEl.textContent = finalText;
        }
        onReady(() => setTimeout(scrambleFrame, 450));
    }

    /* ---------- Buttons: magnetic (desktop) + ripple ---------- */
    const btns = document.querySelectorAll(".btn-glow, .btn-outline");
    if (!isTouch) {
        btns.forEach(btn => {
            btn.addEventListener("mousemove", e => {
                const r = btn.getBoundingClientRect();
                btn.style.transform =
                    "translate(" +
                    (e.clientX - r.left - r.width / 2) * 0.2 +
                    "px," +
                    (e.clientY - r.top - r.height / 2) * 0.4 +
                    "px)";
            });
            btn.addEventListener("mouseleave", () => {
                btn.style.transform = "";
            });
        });
    }
    btns.forEach(btn => {
        btn.addEventListener("click", e => {
            const r = btn.getBoundingClientRect();
            const size = Math.max(r.width, r.height) * 1.6;
            const ripple = document.createElement("span");
            ripple.className = "ripple";
            ripple.style.width = ripple.style.height = size + "px";
            ripple.style.left = e.clientX - r.left - size / 2 + "px";
            ripple.style.top = e.clientY - r.top - size / 2 + "px";
            btn.appendChild(ripple);
            setTimeout(() => ripple.remove(), 650);
        });
    });

    /* ---------- Project card 3D tilt (desktop only, rAF throttled) ---------- */
    if (!isTouch) {
        document.querySelectorAll(".tilt-card").forEach(card => {
            let raf = 0,
                cx = 0,
                cy = 0;
            card.addEventListener("mousemove", e => {
                cx = e.clientX;
                cy = e.clientY;
                if (raf) return;
                raf = requestAnimationFrame(() => {
                    const r = card.getBoundingClientRect();
                    const rx = ((cy - r.top) / r.height - 0.5) * -8;
                    const ry = ((cx - r.left) / r.width - 0.5) * 8;
                    card.style.transform =
                        "perspective(700px) rotateX(" +
                        rx +
                        "deg) rotateY(" +
                        ry +
                        "deg) translateY(-6px)";
                    raf = 0;
                });
            });
            card.addEventListener("mouseleave", () => {
                card.style.transform =
                    "perspective(700px) rotateX(0) rotateY(0) translateY(0)";
            });
        });
    }


    /* ---------- Tap / click burst (transform-only, max ~24 কণা একসাথে) ---------- */
    if (!reduceMotion) {
        const COLORS = ["#ff7a3d", "#ffb347", "#ff5a4f", "#7c8cff", "#ffd9a0"];
        let live = 0;
        document.addEventListener(
            "pointerdown",
            e => {
                if (live > 24) return;
                const n = 9;
                for (let i = 0; i < n; i++) {
                    const p = document.createElement("span");
                    p.className = "burst";
                    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
                    const d = 26 + Math.random() * 34;
                    p.style.cssText =
                        "left:" + e.clientX + "px;top:" + e.clientY + "px;" +
                        "--dx:" + Math.cos(a) * d + "px;--dy:" + Math.sin(a) * d + "px;" +
                        "background:" + COLORS[i % COLORS.length];
                    document.body.appendChild(p);
                    live++;
                    p.addEventListener("animationend", () => {
                        p.remove();
                        live--;
                    });
                }
            },
            { passive: true }
        );
    }

    /* ---------- Hero parallax (শুধু মাউস আছে এমন ডিভাইসে, rAF throttled) ---------- */
    const stage = document.querySelector(".hero-stage");
    if (stage && !isTouch && !reduceMotion) {
        let raf = 0,
            px = 0,
            py = 0;
        hero &&
            hero.addEventListener(
                "mousemove",
                e => {
                    const r = hero.getBoundingClientRect();
                    px = (e.clientX - r.left) / r.width - 0.5;
                    py = (e.clientY - r.top) / r.height - 0.5;
                    if (raf) return;
                    raf = requestAnimationFrame(() => {
                        stage.style.setProperty("--px", px.toFixed(3));
                        stage.style.setProperty("--py", py.toFixed(3));
                        raf = 0;
                    });
                },
                { passive: true }
            );
        hero &&
            hero.addEventListener("mouseleave", () => {
                stage.style.setProperty("--px", 0);
                stage.style.setProperty("--py", 0);
            });
    }

    /* ---------- Particle background (হালকা: 30fps, off-screen হলে বন্ধ) ---------- */
    const canvas = $("particles");
    
    if (canvas && hero && !reduceMotion && !saveData) {
        const ctx = canvas.getContext("2d");
        const N = window.innerWidth < 768 ? 22 : 46;
        const MAX2 = 120 * 120,
            FRAME = 1000 / 30;
        let W = 0,
            H = 0,
            last = 0,
            running = false,
            inView = true;
        const pts = [];

        function size() {
            W = canvas.width = hero.offsetWidth;
            H = canvas.height = hero.offsetHeight;
            pts.forEach(p => {
                p.x = Math.min(p.x, W);
                p.y = Math.min(p.y, H);
            });
        }
        size();
        for (let i = 0; i < N; i++) {
            pts.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vx: (Math.random() - 0.5) * 0.4,
                vy: (Math.random() - 0.5) * 0.4,
                r: Math.random() * 1.6 + 0.6
            });
        }
        let rt;
        window.addEventListener("resize", () => {
            clearTimeout(rt);
            rt = setTimeout(size, 200);
        });

        function draw() {
            ctx.clearRect(0, 0, W, H);
            ctx.fillStyle = "rgba(255, 122, 61, 0.7)";
            ctx.beginPath();
            for (const p of pts) {
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > W) p.vx *= -1;
                if (p.y < 0 || p.y > H) p.vy *= -1;
                ctx.moveTo(p.x + p.r, p.y);
                ctx.arc(p.x, p.y, p.r, 0, 6.2832);
            }
            ctx.fill();
            /* লাইনগুলো ৩টা opacity-বালতিতে ভাগ করে প্রতিটায় একবারই stroke */
            const b = [[], [], []];
            for (let i = 0; i < pts.length; i++) {
                for (let j = i + 1; j < pts.length; j++) {
                    const dx = pts[i].x - pts[j].x,
                        dy = pts[i].y - pts[j].y;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < MAX2)
                        b[d2 < MAX2 * 0.33 ? 0 : d2 < MAX2 * 0.66 ? 1 : 2].push(
                            pts[i],
                            pts[j]
                        );
                }
            }
            const alpha = [0.15, 0.09, 0.04];
            ctx.lineWidth = 1;
            for (let k = 0; k < 3; k++) {
                if (!b[k].length) continue;
                ctx.strokeStyle = "rgba(255, 122, 61, " + alpha[k] + ")";
                ctx.beginPath();
                for (let m = 0; m < b[k].length; m += 2) {
                    ctx.moveTo(b[k][m].x, b[k][m].y);
                    ctx.lineTo(b[k][m + 1].x, b[k][m + 1].y);
                }
                ctx.stroke();
            }
        }
        function tick(t) {
            if (!running) return;
            requestAnimationFrame(tick);
            if (t - last < FRAME) return;
            last = t;
            draw();
        }
        function sync() {
            const should = inView && !document.hidden;
            if (should && !running) {
                running = true;
                requestAnimationFrame(tick);
            } else if (!should) running = false;
        }
        new IntersectionObserver(en => {
            inView = en[0].isIntersecting;
            sync();
        }).observe(hero);
        document.addEventListener("visibilitychange", sync);
        sync();
    }

    /* ============================================================
       v4 — Motion pack
       নিয়ম: সব কিছু transform/translate/opacity (GPU), rAF throttled,
       স্ক্রিনের বাইরে বা ট্যাব লুকালে বন্ধ। ফোন ধীর হলে নিচের FPS পাহারাদার
       html এ .low-fx বসায় — তখন ভারী effect গুলো আপনাআপনি বন্ধ হয়।
       ============================================================ */
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mk = (tag, cls, parent) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        (parent || document.body).appendChild(e);
        return e;
    };
    const lowEnd =
        (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
    if (lowEnd || saveData) root.classList.add("low-fx");

    /* ---------- ০) স্ক্রল চলার সময় শোভাবর্ধক infinite animation থামে ----------
       (ভাসমান চিহ্ন, ঘুরন্ত বর্ডার ইত্যাদি) — স্ক্রল থামলে ১৬০ms পরে আবার চলে।
       এতে স্ক্রলের সময় GPU/CPU শুধু আসল কাজটাই করে → ফোনে মসৃণ। */
    let scrollIdleT = 0;
    scrollHooks.push(() => {
        root.classList.add("is-scrolling");
        clearTimeout(scrollIdleT);
        scrollIdleT = setTimeout(() => root.classList.remove("is-scrolling"), 160);
    });

    /* ---------- ১) FPS পাহারাদার: ধীর হলে .low-fx ---------- */
    function probeFps(ms, minFps) {
        let t0 = 0,
            frames = 0;
        (function f(t) {
            if (document.hidden) return; // ট্যাব লুকানো — মাপা বাতিল
            if (!t0) t0 = t;
            frames++;
            if (t - t0 < ms) return requestAnimationFrame(f);
            if (frames / ((t - t0) / 1000) < minFps)
                root.classList.add("low-fx");
        })(performance.now());
    }
    onReady(() => setTimeout(() => probeFps(2000, 34), 2600)); /* hero ঢোকা শেষ হওয়ার পর মাপি */
    let scrollProbed = false;
    scrollHooks.push(y => {
        if (scrollProbed || y < 250) return;
        scrollProbed = true;
        probeFps(1400, 30);
    });

    /* ---------- ২) Hero টাইপ করা লাইন ---------- */
    const typedEl = $("typedText");
    if (typedEl && hero && !reduceMotion) {
        const words = [
            "pixel-perfect interfaces",
            "Node.js REST APIs",
            "MongoDB-backed apps",
            "installable PWAs",
            "everything from my phone"
        ];
        let wi = 0,
            ci = words[0].length,
            erasing = true;
        const step = () => {
            if (document.hidden || !hero.classList.contains("in-view")) {
                setTimeout(step, 600);
                return;
            }
            if (erasing) {
                typedEl.textContent = words[wi].slice(0, --ci);
                if (ci <= 0) {
                    erasing = false;
                    wi = (wi + 1) % words.length;
                    setTimeout(step, 320);
                } else setTimeout(step, 30);
            } else {
                typedEl.textContent = words[wi].slice(0, ++ci);
                if (ci >= words[wi].length) {
                    erasing = true;
                    setTimeout(step, 1900);
                } else setTimeout(step, 60);
            }
        };
        onReady(() => setTimeout(step, 2400));
    }

    /* ---------- ৩) Nav: স্ক্রল ডাউনে লুকায়, আপে দেখায় + চলন্ত underline ---------- */
    const navEl = $("nav");
    if (navEl) {
        let lastY = window.scrollY;
        scrollHooks.push(y => {
            const dy = y - lastY;
            if (Math.abs(dy) > 6) {
                const menuOpen = navLinks && navLinks.classList.contains("open");
                navEl.classList.toggle(
                    "nav-hide",
                    dy > 0 && y > 320 && !menuOpen
                );
                lastY = y;
            }
            navEl.classList.toggle("nav-solid", y > 40);
        });
        navEl.addEventListener("focusin", () =>
            navEl.classList.remove("nav-hide")
        );
    }
    if (navLinks && navAnchors.length) {
        const pill = mk("span", "nav-pill", navLinks);
        root.classList.add("has-pill");
        let hovering = null;
        const place = el => {
            if (!el || window.innerWidth <= 768) {
                pill.style.opacity = "0";
                return;
            }
            pill.style.opacity = "1";
            pill.style.transform =
                "translateX(" + el.offsetLeft + "px) scaleX(" + el.offsetWidth + ")";
        };
        const activeLink = () =>
            navLinks.querySelector("a.active") || navAnchors[0];
        const sync = () => place(hovering || activeLink());
        navLinks.querySelectorAll("a").forEach(a => {
            a.addEventListener("mouseenter", () => {
                hovering = a;
                sync();
            });
            a.addEventListener("focus", () => {
                hovering = a;
                sync();
            });
        });
        navLinks.addEventListener("mouseleave", () => {
            hovering = null;
            sync();
        });
        new MutationObserver(sync).observe(navLinks, {
            attributes: true,
            attributeFilter: ["class"],
            subtree: true
        });
        window.addEventListener("resize", sync);
        window.addEventListener("load", sync);
        if (document.fonts && document.fonts.ready)
            document.fonts.ready.then(sync);
        sync();
    }

    /* ---------- ৪) Hero: স্ক্রলে হালকা parallax (ফোনে অর্ধেক) ---------- */
    const heroContent = document.querySelector(".hero-content");
    const heroImage = document.querySelector(".hero-image");
    if (heroContent && heroImage && !reduceMotion) {
        const k = isTouch ? 0.5 : 1;
        scrollHooks.push(y => {
            if (y > window.innerHeight * 1.1) return;
            heroContent.style.translate = "0 " + (y * -0.08 * k).toFixed(1) + "px";
            heroImage.style.translate = "0 " + (y * 0.07 * k).toFixed(1) + "px";
        });
    }

    /* ---------- ৫) Marquee: স্ক্রলের গতিতে হেলে যায় ---------- */
    const marqueeEl = document.querySelector(".marquee");
    if (marqueeEl && !reduceMotion) {
        let skew = 0,
            target = 0,
            lastSY = window.scrollY,
            running = false,
            visible = false;
        new IntersectionObserver(en => {
            visible = en[0].isIntersecting;
        }).observe(marqueeEl);
        const stepSkew = () => {
            skew += (target - skew) * 0.14;
            target *= 0.9;
            marqueeEl.style.transform = "skewX(" + (-skew).toFixed(2) + "deg)";
            if (Math.abs(skew) > 0.03 || Math.abs(target) > 0.03)
                requestAnimationFrame(stepSkew);
            else {
                running = false;
                marqueeEl.style.transform = "";
            }
        };
        scrollHooks.push(y => {
            const v = y - lastSY;
            lastSY = y;
            if (!visible || root.classList.contains("low-fx")) return;
            target = clamp(v * 0.3, -9, 9);
            if (!running) {
                running = true;
                requestAnimationFrame(stepSkew);
            }
        });
    }

    /* ---------- ৬) ভাসমান কোড চিহ্ন (ব্যাকগ্রাউন্ড) ---------- */
    if (!reduceMotion) {
        const box = document.createElement("div");
        box.className = "float-syms";
        box.setAttribute("aria-hidden", "true");
        const syms = ["{ }", "</>", "( )", "=>", "[ ]", "&&", "#", "//", "<div>", "API", "JS", "0x", "++", "${}"];
        const cols = ["#ff7a3d", "#ffb347", "#ff5a4f", "#7c8cff"];
        const n = window.innerWidth < 768 ? 6 : 10;
        for (let i = 0; i < n; i++) {
            const e = document.createElement("span");
            e.textContent = syms[i % syms.length];
            e.style.cssText =
                "--x:" + (4 + Math.random() * 92).toFixed(1) + "%;" +
                "--fs:" + (14 + Math.random() * 18).toFixed(0) + "px;" +
                "--c:" + cols[i % cols.length] + ";" +
                "--o:" + (0.06 + Math.random() * 0.09).toFixed(2) + ";" +
                "--d:" + (20 + Math.random() * 18).toFixed(1) + "s;" +
                "--dl:-" + (Math.random() * 30).toFixed(1) + "s;" +
                "--sx:" + (Math.random() * 120 - 60).toFixed(0) + "px;" +
                "--r:" + (Math.random() * 120 - 60).toFixed(0) + "deg";
            box.appendChild(e);
        }
        document.body.prepend(box);
    }

    /* ---------- ৭) Cursor dot + ring + লেজ + কার্ডে স্পটলাইট (শুধু মাউস) ---------- */
    if (!isTouch && !reduceMotion) {
        const dot = mk("div", "cur-dot");
        const ring = mk("div", "cur-ring");
        const trailBox = mk("div", "cur-trail");
        const trail = [];
        for (let i = 0; i < 6; i++)
            trail.push({ el: mk("i", "", trailBox), x: 0, y: 0 });
        let tx = 0,
            ty = 0,
            rx = 0,
            ry = 0,
            first = true,
            running = false,
            dirty = false,
            spotEl = null;
        const loop = () => {
            rx += (tx - rx) * 0.2;
            ry += (ty - ry) * 0.2;
            ring.style.translate = rx.toFixed(1) + "px " + ry.toFixed(1) + "px";
            let busy = Math.abs(tx - rx) > 0.3 || Math.abs(ty - ry) > 0.3;
            if (!root.classList.contains("low-fx")) {
                let px = tx,
                    py = ty;
                for (const t of trail) {
                    t.x += (px - t.x) * 0.35;
                    t.y += (py - t.y) * 0.35;
                    t.el.style.translate = t.x.toFixed(1) + "px " + t.y.toFixed(1) + "px";
                    if (Math.abs(px - t.x) > 0.3 || Math.abs(py - t.y) > 0.3)
                        busy = true;
                    px = t.x;
                    py = t.y;
                }
            }
            if (dirty && spotEl) {
                const r = spotEl.getBoundingClientRect();
                spotEl.style.setProperty("--mx", (tx - r.left).toFixed(0) + "px");
                spotEl.style.setProperty("--my", (ty - r.top).toFixed(0) + "px");
            }
            dirty = false;
            if (busy) requestAnimationFrame(loop);
            else running = false;
        };
        window.addEventListener(
            "pointermove",
            e => {
                if (e.pointerType !== "mouse") return;
                tx = e.clientX;
                ty = e.clientY;
                dot.style.translate = tx + "px " + ty + "px";
                if (first) {
                    first = false;
                    rx = tx;
                    ry = ty;
                    trail.forEach(t => {
                        t.x = tx;
                        t.y = ty;
                    });
                }
                root.classList.add("cursor-on");
                dirty = true;
                if (!running) {
                    running = true;
                    requestAnimationFrame(loop);
                }
            },
            { passive: true }
        );
        document.addEventListener(
            "pointerover",
            e => {
                if (e.pointerType !== "mouse") return;
                const hot = e.target.closest("a, button, .phone, .zoom-chip");
                const card = !hot && e.target.closest(".project-card, .skill-card, .stat, .code-card");
                ring.classList.toggle("hot", !!hot);
                ring.classList.toggle("card", !!card);
                const next = e.target.closest(".skill-card, .stat");
                if (spotEl && spotEl !== next) {
                    spotEl.style.setProperty("--mx", "-999px");
                    spotEl.style.setProperty("--my", "-999px");
                }
                spotEl = next;
            },
            { passive: true }
        );
        document.addEventListener("pointerdown", () => ring.classList.add("down"), { passive: true });
        document.addEventListener("pointerup", () => ring.classList.remove("down"), { passive: true });
        root.addEventListener("mouseleave", () => root.classList.remove("cursor-on"));
        root.addEventListener("mouseenter", () => !first && root.classList.add("cursor-on"));

        /* ম্যাগনেটিক সোশ্যাল আইকন (translate প্রপার্টি — hover এর transform এর সাথে সংঘর্ষ নেই) */
        document.querySelectorAll(".social-links a, #backToTop").forEach(el => {
            el.addEventListener("mousemove", e => {
                const r = el.getBoundingClientRect();
                el.style.translate =
                    (e.clientX - r.left - r.width / 2) * 0.35 + "px " +
                    (e.clientY - r.top - r.height / 2) * 0.35 + "px";
            });
            el.addEventListener("mouseleave", () => (el.style.translate = ""));
        });
    }

    /* ---------- ৮) ডান পাশের section dots ---------- */
    {
        const items = [
            ["home", "Home"],
            ["about", "About"],
            ["skills", "Skills"],
            ["fullstack", "Full Stack"],
            ["collaborations", "Collaborations"],
            ["projects", "Projects"]
        ];
        const wrap = mk("nav", "side-dots");
        wrap.setAttribute("aria-label", "Sections");
        const links = {};
        items.forEach(([id, label]) => {
            const a = mk("a", "", wrap);
            a.href = "#" + id;
            a.dataset.label = label;
            a.setAttribute("aria-label", label);
            links[id] = a;
        });
        const dotObs = new IntersectionObserver(
            entries =>
                entries.forEach(en => {
                    if (!en.isIntersecting) return;
                    Object.keys(links).forEach(k =>
                        links[k].classList.toggle("active", k === en.target.id)
                    );
                }),
            { rootMargin: "-45% 0px -50% 0px" }
        );
        items.forEach(([id]) => {
            const sec = $(id);
            if (sec) dotObs.observe(sec);
        });
    }

    /* ---------- ৯) ফোন: Android এ ফোন কাত করলে hero ছবি নড়ে ---------- */
    if (
        isTouch &&
        !reduceMotion &&
        hero &&
        "DeviceOrientationEvent" in window &&
        typeof DeviceOrientationEvent.requestPermission !== "function"
    ) {
        const st = document.querySelector(".hero-stage");
        let raf = 0,
            gx = 0,
            gy = 0;
        window.addEventListener(
            "deviceorientation",
            e => {
                if (!st || e.gamma == null) return;
                if (root.classList.contains("low-fx") || !hero.classList.contains("in-view")) return;
                gx = clamp(e.gamma / 35, -0.5, 0.5);
                gy = clamp(((e.beta || 0) - 55) / 70, -0.5, 0.5);
                if (raf) return;
                raf = requestAnimationFrame(() => {
                    st.style.setProperty("--px", gx.toFixed(3));
                    st.style.setProperty("--py", gy.toFixed(3));
                    raf = 0;
                });
            },
            { passive: true }
        );
    }

    /* ---------- ১০) অন্য পেজে যাওয়ার সময় পর্দা ---------- */
    if (!reduceMotion) {
        const veil = mk("div", "page-veil");
        veil.setAttribute("aria-hidden", "true");
        document.addEventListener("click", e => {
            const a = e.target.closest("a[href]");
            if (!a || e.defaultPrevented) return;
            const href = a.getAttribute("href");
            if (
                !href ||
                href.startsWith("#") ||
                a.target === "_blank" ||
                a.hasAttribute("download") ||
                e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
                e.button !== 0 ||
                a.origin !== location.origin
            )
                return;
            e.preventDefault();
            veil.classList.add("on");
            setTimeout(() => (location.href = a.href), 430);
        });
        window.addEventListener("pageshow", e => {
            if (e.persisted) veil.classList.remove("on");
        });
    }

});
