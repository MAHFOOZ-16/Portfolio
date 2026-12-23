import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent, useSpring } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import './ScrollyHero.css';

const TOTAL_FRAMES = 60;
const FRAME_PATHS = Array.from({ length: TOTAL_FRAMES }, (_, i) => {
  const idx = String(i).padStart(2, '0');
  return `/sequence/frame_${idx}_delay-0.067s.png`;
});

/* ── Mobile Hero (static, clean) ── */
function MobileHero() {
  return (
    <section className="scrolly-mobile-hero" id="home">
      <div className="scrolly-mobile-img">
        <img src="/sequence/frame_00_delay-0.067s.png" alt="Ahmed Mahfooz Ali Khan" />
        <div className="scrolly-mobile-gradient" />
      </div>
      <div className="scrolly-mobile-content">
        <div className="scrolly-mobile-line" />
        <h1 className="scrolly-mobile-statement">
          Where machines think<br />& shields never break.
        </h1>
        <div className="scrolly-mobile-tags">
          <div className="scrolly-mobile-tag-group">
            <span className="scrolly-mobile-label scrolly-mobile-label--cyan">AI / ML</span>
            <span className="scrolly-mobile-detail">TensorFlow · LangChain · RAG</span>
          </div>
          <div className="scrolly-mobile-tag-group">
            <span className="scrolly-mobile-label scrolly-mobile-label--green">Cybersecurity</span>
            <span className="scrolly-mobile-detail">Pen Testing · IoT · OWASP</span>
          </div>
        </div>
        <div className="scrolly-mobile-scroll">
          <ChevronDown size={16} />
        </div>
      </div>
    </section>
  );
}

export default function ScrollyHero() {
  const mediaQuery = '(prefers-reduced-motion: reduce)';
  const [isReduced, setIsReduced] = useState(() => window.matchMedia(mediaQuery).matches);

  useEffect(() => {
    const query = window.matchMedia(mediaQuery);
    const handleChange = (event) => setIsReduced(event.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return isReduced || navigator.connection?.saveData ? <MobileHero /> : <AnimatedHero />;
}

function AnimatedHero() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const imagesRef = useRef([]);
  const currentFrameRef = useRef(0);
  const drawnFrameRef = useRef(-1);
  const rafRef = useRef(null);
  const forceDrawRef = useRef(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });
  // Use one damped motion value for both text and the canvas sequence, so
  // fade and translate settle together rather than jumping on scroll ticks.
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 30, mass: 0.3 });

  const drawFrame = useCallback((frameIndex) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const img = imagesRef.current[frameIndex];
    if (!canvas || !ctx || !img?.complete || !img.naturalWidth) return;

    // Avoid oversizing the backing buffer on high-density displays.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const pixelWidth = Math.round(w * dpr);
    const pixelHeight = Math.round(h * dpr);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(pixelWidth / w, 0, 0, pixelHeight / h, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = w / h;
    const isMobilePortrait = canvasAspect < 0.85;
    let drawW, drawH, offsetX, offsetY;

    if (isMobilePortrait) {
      // Mobile portrait: show head-to-chest, leave bottom 30% for text
      // Scale image to fill width, then position vertically so face is centered in top 65%
      const visibleH = h * 0.65;       // top 65% for image
      drawW = w * 1.05;                // slight overflow for edge coverage
      drawH = drawW / imgAspect;
      // If image isn't tall enough to fill the visible zone, scale up
      if (drawH < visibleH) {
        drawH = visibleH;
        drawW = drawH * imgAspect;
      }
      offsetX = (w - drawW) / 2;
      // Center face in top portion (shift up slightly)
      offsetY = (visibleH - drawH) / 2 - (drawH * 0.05);

      // Clip to top 65% so the bottom 35% stays pure dark
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, visibleH);
      ctx.clip();
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      ctx.restore();
      return;
    } else {
      // Desktop/tablet: cover with slight zoom
      const zoom = 1.12;
      if (canvasAspect > imgAspect) {
        drawW = w * zoom;
        drawH = drawW / imgAspect;
      } else {
        drawH = h * zoom;
        drawW = drawH * imgAspect;
      }
      offsetX = (w - drawW) / 2 - (drawW * 0.01);
      offsetY = (h - drawH) / 2 - (drawH * 0.02);
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }, []);

  // Draw no more than once per paint, falling back to the nearest available
  // frame while images arrive or if one image fails.
  const scheduleDraw = useCallback((force = false) => {
    if (force) forceDrawRef.current = true;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const desired = currentFrameRef.current;
      let nearest = -1;
      let distance = Infinity;
      imagesRef.current.forEach((img, i) => {
        if (img?.complete && img.naturalWidth && Math.abs(i - desired) < distance) {
          nearest = i;
          distance = Math.abs(i - desired);
        }
      });
      if (nearest !== -1 && (forceDrawRef.current || drawnFrameRef.current !== nearest)) {
        drawFrame(nearest);
        drawnFrameRef.current = nearest;
      }
      forceDrawRef.current = false;
    });
  }, [drawFrame]);

  useEffect(() => {
    let disposed = false;
    let next = 0;
    let pending = 0;
    const images = [];
    imagesRef.current = images;
    drawnFrameRef.current = -1;
    currentFrameRef.current = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(smoothProgress.get() * TOTAL_FRAMES)));

    // Load a tiny batch first, so the first frame paints without waiting for
    // the other 59 downloads. Limit parallel requests to leave bandwidth for
    // typography, styles and the rest of the page.
    function loadNext() {
      while (!disposed && pending < 4 && next < TOTAL_FRAMES) {
        const i = next++;
        pending++;
        const img = new Image();
        images[i] = img;
        img.decoding = 'async';
        img.fetchPriority = i === 0 ? 'high' : 'low';
        img.onload = img.onerror = () => {
          pending--;
          if (!disposed) {
            scheduleDraw();
            loadNext();
          }
        };
        img.src = FRAME_PATHS[i];
      }
    }
    loadNext();

    const handleResize = () => scheduleDraw(true);
    window.addEventListener('resize', handleResize);
    return () => {
      disposed = true;
      images.forEach(img => {
        img.onload = null;
        img.onerror = null;
      });
      imagesRef.current = [];
      window.removeEventListener('resize', handleResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [scheduleDraw, smoothProgress]);

  useMotionValueEvent(smoothProgress, 'change', (progress) => {
    const frameIndex = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(progress * TOTAL_FRAMES)));
    if (frameIndex !== currentFrameRef.current) {
      currentFrameRef.current = frameIndex;
      scheduleDraw();
    }
  });

  /* ── Scroll-linked transforms ── */

  // Section 1: Statement (0–25%)
  const s1Opacity = useTransform(smoothProgress, [0, 0.05, 0.2, 0.28], [0, 1, 1, 0]);
  const s1Y = useTransform(smoothProgress, [0, 0.05, 0.2, 0.28], [30, 0, 0, -40]);

  // Section 2: AI/ML — top-left (30–55%)
  const s2Opacity = useTransform(smoothProgress, [0.28, 0.35, 0.5, 0.58], [0, 1, 1, 0]);
  const s2Y = useTransform(smoothProgress, [0.28, 0.35, 0.5, 0.58], [40, 0, 0, -40]);

  // Section 3: Cybersecurity — bottom-right (60–85%)
  const s3Opacity = useTransform(smoothProgress, [0.58, 0.65, 0.8, 0.88], [0, 1, 1, 0]);
  const s3Y = useTransform(smoothProgress, [0.58, 0.65, 0.8, 0.88], [40, 0, 0, -40]);

  // Scroll hint
  const scrollHintOpacity = useTransform(smoothProgress, [0, 0.06], [1, 0]);

  return (
    <section ref={containerRef} className="scrolly-container" id="home">
      <div className="scrolly-sticky">
        <canvas ref={canvasRef} className="scrolly-canvas" />
        <div className="scrolly-vignette" />
        <div className="scrolly-bottom-mask" />

        {/* ── Section 1: Minimal bottom statement ── */}
        <motion.div
          className="scrolly-overlay scrolly-overlay--s1"
          style={{ opacity: s1Opacity, y: s1Y }}
        >
          <div className="scrolly-s1">
            <div className="scrolly-s1-line" />
            <h1 className="scrolly-s1-text">
              Where machines think<br />& shields never break.
            </h1>
            <p className="scrolly-s1-sub">Scroll to explore</p>
          </div>
        </motion.div>

        {/* ── Section 2: AI/ML — TOP LEFT ── */}
        <motion.div
          className="scrolly-overlay scrolly-overlay--s2"
          style={{ opacity: s2Opacity, y: s2Y }}
        >
          <div className="scrolly-block">
            <span className="scrolly-block-label scrolly-block-label--cyan">AI / ML</span>
            <h2 className="scrolly-block-heading">
              Engineering<br />
              <span className="scrolly-accent--cyan">intelligent systems</span><br />
              that learn & evolve.
            </h2>
            <div className="scrolly-block-tags">
              <span>TensorFlow</span>
              <span>LangChain</span>
              <span>RAG</span>
              <span>Scikit-learn</span>
            </div>
          </div>
        </motion.div>

        {/* ── Section 3: Cybersecurity — BOTTOM RIGHT ── */}
        <motion.div
          className="scrolly-overlay scrolly-overlay--s3"
          style={{ opacity: s3Opacity, y: s3Y }}
        >
          <div className="scrolly-block">
            <span className="scrolly-block-label scrolly-block-label--green">Cybersecurity</span>
            <h2 className="scrolly-block-heading">
              Fortifying<br />
              <span className="scrolly-accent--green">digital frontiers</span><br />
              against threats.
            </h2>
            <div className="scrolly-block-tags">
              <span>Pen Testing</span>
              <span>IoT Security</span>
              <span>OWASP</span>
            </div>
          </div>
        </motion.div>

        {/* Scroll hint */}
        <motion.div className="scrolly-scroll-hint" style={{ opacity: scrollHintOpacity }}>
          <ChevronDown size={16} className="scrolly-scroll-arrow" />
        </motion.div>
      </div>
    </section>
  );
}
