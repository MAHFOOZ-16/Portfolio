import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './LetsConnectCanvas.css';

export default function LetsConnectCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = 1800;
    const scale = size / 3000;
    canvas.width = size;
    canvas.height = size;
    const mobile = window.innerWidth <= 768;
    const particleCount = mobile ? 700 : 1300;
    const maxSettled = mobile ? 4000 : 7000;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const mask = document.createElement('canvas');
    const settled = document.createElement('canvas');
    mask.width = settled.width = size;
    mask.height = settled.height = size;
    const maskCtx = mask.getContext('2d');
    const settledCtx = settled.getContext('2d');
    if (!maskCtx || !settledCtx) return;

    const particles = [];
    let maskPixels;
    let settledCount = 0;
    let started = false;
    let visible = false;

    function drawTitle(target) {
      target.fillStyle = '#fff';
      target.font = `bold ${250 * scale}px Inter, system-ui, sans-serif`;
      target.textAlign = 'center';
      target.textBaseline = 'middle';
      target.fillText("LET'S CONNECT", size / 2, size / 2);
    }

    if (reducedMotion) {
      drawTitle(ctx);
      return;
    }

    function makeFlake(index, fastForward) {
      const flake = { x: 0, x2: 0, y: 0, s: 0 };
      particles[index] = flake;
      flake.timeline = gsap.timeline({ repeat: -1, repeatRefresh: true })
        .fromTo(flake, {
          x: () => -400 * scale + (size + 800 * scale) * Math.random(),
          y: -15 * scale,
          s: () => gsap.utils.random(1.8, 7, 0.1) * scale,
          x2: -500 * scale
        }, {
          ease: 'none',
          y: size,
          x: () => `+=${gsap.utils.random(-400, 400, 1) * scale}`,
          x2: 500 * scale
        })
        .seek(fastForward ? Math.random() * 99 : 0)
        .timeScale(flake.s / (37 * scale));
    }

    function drawFlake(target, flake) {
      target.beginPath();
      const radius = Math.max(0.1, flake.s * gsap.utils.interpolate(1, .2, flake.y / size));
      target.arc(flake.x + flake.x2, flake.y, radius, 0, Math.PI * 2);
      target.fill();
    }

    function render() {
      if (!visible) return;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(settled, 0, 0);
      ctx.fillStyle = '#fff';
      for (let i = 0; i < particles.length; i++) {
        const flake = particles[i];
        const x = Math.floor(flake.x + flake.x2);
        const y = Math.floor(flake.y);
        const insideMask = x >= 0 && x < size && y >= 0 && y < size;
        // Read the cached mask, not a canvas pixel per particle on every frame.
        if (settledCount < maxSettled && insideMask
            && maskPixels[(y * size + x) * 4 + 3] > 150 && Math.random() > 0.5) {
          drawFlake(settledCtx, flake);
          settledCount++;
          flake.timeline.kill();
          // Recycle the active slot; the settled particle is now on a static layer.
          makeFlake(i, false);
        } else {
          drawFlake(ctx, flake);
        }
      }
    }

    function setVisible(next) {
      if (next === visible) return;
      visible = next;
      if (next) {
        if (!started) {
          drawTitle(maskCtx);
          maskPixels = maskCtx.getImageData(0, 0, size, size).data;
          settledCtx.fillStyle = '#fff';
          for (let i = 0; i < particleCount; i++) makeFlake(i, true);
          started = true;
        } else {
          particles.forEach(p => p.timeline.resume());
        }
        gsap.ticker.add(render);
      } else {
        gsap.ticker.remove(render);
        particles.forEach(p => p.timeline.pause());
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    }, { threshold: 0.05 });
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      setVisible(false);
      particles.forEach(p => p.timeline.kill());
    };
  }, []);

  return (
    <div className="lets-connect-bg">
      <canvas ref={canvasRef} role="img" aria-label="Let's connect" />
    </div>
  );
}
