import { createNoise3D } from 'https://cdn.skypack.dev/simplex-noise@4.0.1';

// Adapted from the Aceternity UI WavyBackground React Component
function initWavyBackground() {
    const canvas = document.getElementById('wavy-canvas');
    if (!canvas) return;

    const noise = createNoise3D();
    const ctx = canvas.getContext("2d");

    let w, h, nt, i, x;
    const blur = 15;
    const speed = "slow";
    const waveOpacity = 0.3;

    // Using the application's base pastel color instead of plain 'black' to match the theme
    const backgroundFill = "#fdfbf7"; // Warm off-white

    const waveColors = [
        "#e6d5c3", // Soft beige brown
        "#d9c2a7", // Warm sand
        "#ccb08b", // Light mocha
        "#e8dcd0", // Pale almond
        "#dac5b0", // Soft taupe
    ];

    const getSpeed = () => {
        switch (speed) {
            case "slow": return 0.001;
            case "fast": return 0.002;
            default: return 0.001;
        }
    };

    const isSafari = typeof window !== "undefined" && navigator.userAgent.includes("Safari") && !navigator.userAgent.includes("Chrome");

    const init = () => {
        w = ctx.canvas.width = window.innerWidth;
        h = ctx.canvas.height = window.innerHeight;
        ctx.filter = `blur(${blur}px)`;

        if (isSafari) {
            canvas.style.filter = `blur(${blur}px)`;
        }

        nt = 0;
        window.onresize = function () {
            w = ctx.canvas.width = window.innerWidth;
            h = ctx.canvas.height = window.innerHeight;
            ctx.filter = `blur(${blur}px)`;
        };
        render();
    };

    const drawWave = (n) => {
        nt += getSpeed();
        for (i = 0; i < n; i++) {
            ctx.beginPath();
            ctx.lineWidth = 50;
            ctx.strokeStyle = waveColors[i % waveColors.length];
            for (x = 0; x < w; x += 5) {
                var y = noise(x / 800, 0.3 * i, nt) * 100;
                ctx.lineTo(x, y + h * 0.5);
            }
            ctx.stroke();
            ctx.closePath();
        }
    };

    let animationId;
    const render = () => {
        ctx.fillStyle = backgroundFill;
        ctx.globalAlpha = waveOpacity;
        ctx.fillRect(0, 0, w, h);
        drawWave(5);
        animationId = requestAnimationFrame(render);
    };

    init();
}

// Ensure DOM is ready, then initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWavyBackground);
} else {
    initWavyBackground();
}
