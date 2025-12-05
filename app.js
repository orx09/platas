// app.js - Roccoflower (Versión Mejorada con BD de Plantas)
// Sistema de reconocimiento de flores con IA + Base de Datos Local

let video = null;
let canvasOverlay = null;
let overlayCtx = null;
let classifier = null;
let stream = null;
let facingMode = "environment";
let autoScan = false;
let autoIntervalId = null;
let lastResult = null;
let isModelLoaded = false;
let isCameraActive = false;

// 🌸 BASE DE DATOS DE PLANTAS
const PLANTAS_DB = {
  "rosa": {
    nombre: "Rosa",
    nombreCientifico: "Rosa spp.",
    descripcion: "Flor clásica con pétalos en espiral, símbolo universal del amor. Disponible en múltiples colores.",
    cuidados: "Requiere sol directo 6h/día, riego regular, suelo bien drenado.",
    imagen: "Imagenes/Rosa.jpg",
    keywords: ["rose", "rosa", "flower"]
  },
  "girasol": {
    nombre: "Girasol",
    nombreCientifico: "Helianthus annuus",
    descripcion: "Flor grande y amarilla que sigue al sol. Puede alcanzar hasta 3 metros de altura.",
    cuidados: "Pleno sol, riego moderado, suelo fértil. Muy resistente.",
    imagen: "Imagenes/Girasol.jpg",
    keywords: ["sunflower", "girasol"]
  },
  "margarita": {
    nombre: "Margarita",
    nombreCientifico: "Bellis perennis",
    descripcion: "Flor blanca con centro amarillo, simple y elegante. Muy común en jardines.",
    cuidados: "Sol parcial, riego moderado, resistente al frío.",
    imagen: "Imagenes/Margarita.jpg",
    keywords: ["daisy", "margarita", "marguerite"]
  },
  "hibisco": {
    nombre: "Hibisco",
    nombreCientifico: "Hibiscus rosa-sinensis",
    descripcion: "Flor tropical de colores vibrantes con 5 pétalos grandes. Atrae colibríes.",
    cuidados: "Sol abundante, riego frecuente, clima cálido. Sensible al frío.",
    imagen: "Imagenes/Hibisco.jpg",
    keywords: ["hibiscus", "hibisco"]
  },
  "tulipan": {
    nombre: "Tulipán",
    nombreCientifico: "Tulipa spp.",
    descripcion: "Flor bulbosa primaveral con forma de copa. Originaria de Turquía.",
    cuidados: "Sol directo, riego moderado en crecimiento, suelo arenoso.",
    imagen: "Imagenes/Tulipan.jpg",
    keywords: ["tulip", "tulipan"]
  },
  "clavel": {
    nombre: "Clavel",
    nombreCientifico: "Dianthus caryophyllus",
    descripcion: "Flor con pétalos dentados y fragancia dulce. Muy duradera como flor cortada.",
    cuidados: "Sol directo, riego regular sin encharcar, poda de flores marchitas.",
    imagen: "Imagenes/Clavel.jpg",
    keywords: ["carnation", "clavel", "pink"]
  },
  "lirio": {
    nombre: "Lirio",
    nombreCientifico: "Lilium spp.",
    descripcion: "Flor elegante con 6 pétalos y estambres prominentes. Muy fragante.",
    cuidados: "Media sombra, riego constante, suelo rico en materia orgánica.",
    imagen: "Imagenes/Lirio.jpg",
    keywords: ["lily", "lirio", "lilium"]
  },
  "crisantemo": {
    nombre: "Crisantemo",
    nombreCientifico: "Chrysanthemum spp.",
    descripcion: "Flor otoñal con múltiples pétalos en forma de pompón o margarita.",
    cuidados: "Sol parcial, riego regular, florece en otoño.",
    imagen: "Imagenes/Crisantemo.jpg",
    keywords: ["chrysanthemum", "crisantemo", "mum"]
  },
  "orquidea": {
    nombre: "Orquídea",
    nombreCientifico: "Orchidaceae",
    descripcion: "Flor exótica y sofisticada con formas únicas. Una de las familias más grandes de plantas.",
    cuidados: "Luz indirecta, humedad alta, riego por inmersión semanal.",
    imagen: "Imagenes/Orquidea.jpg",
    keywords: ["orchid", "orquidea"]
  },
  "geranio": {
    nombre: "Geranio",
    nombreCientifico: "Pelargonium spp.",
    descripcion: "Flor en racimos, muy resistente y fácil de cuidar. Popular en balcones.",
    cuidados: "Sol abundante, riego moderado dejando secar entre riegos.",
    imagen: "Imagenes/Geranio.jpg",
    keywords: ["geranium", "geranio"]
  }
};

// Función para buscar coincidencias en la base de datos
function buscarPlantaEnDB(labelMobileNet) {
  const labelLower = labelMobileNet.toLowerCase();
  
  // Buscar coincidencia exacta o por keywords
  for (const [key, planta] of Object.entries(PLANTAS_DB)) {
    // Coincidencia en keywords
    if (planta.keywords.some(keyword => labelLower.includes(keyword))) {
      return { key, ...planta, coincidencia: "alta" };
    }
    
    // Coincidencia parcial en el nombre
    if (labelLower.includes(key) || key.includes(labelLower.split(',')[0])) {
      return { key, ...planta, coincidencia: "media" };
    }
  }
  
  return null; // No se encontró coincidencia
}

// Inicialización
window.addEventListener("load", initApp);

function initApp() {
  video = document.getElementById("video");
  canvasOverlay = document.getElementById("overlay");
  overlayCtx = canvasOverlay.getContext("2d");

  // Event listeners
  document.getElementById("startBtn").addEventListener("click", startCamera);
  document.getElementById("stopBtn").addEventListener("click", stopCamera);
  document.getElementById("scanBtn").addEventListener("click", scanOnce);
  document.getElementById("switchBtn").addEventListener("click", switchCamera);
  document.getElementById("saveBtn").addEventListener("click", saveResult);
  document.getElementById("searchBtn").addEventListener("click", openImageSearch);
  document.getElementById("autoBtn").addEventListener("click", toggleAuto);

  updateStatus("🚀 Sistema listo. Cargando modelo de IA...", "⚡");
  loadModel();
}

function updateStatus(msg, icon = "⚡") {
  const statusText = document.getElementById("statusText");
  const statusIcon = document.querySelector(".status-icon");
  
  if (statusText) statusText.textContent = msg;
  if (statusIcon) statusIcon.textContent = icon;
  
  const status = document.getElementById("status");
  if (status) {
    status.style.animation = "none";
    setTimeout(() => {
      status.style.animation = "slideIn 0.5s ease-out";
    }, 10);
  }
}

function loadModel() {
  const loadingOverlay = document.getElementById("loadingOverlay");
  
  try {
    classifier = ml5.imageClassifier("MobileNet", modelLoaded);
  } catch (error) {
    console.error("Error al cargar ml5:", error);
    updateStatus("❌ Error al cargar modelo. Recarga la página.", "⚠️");
    if (loadingOverlay) {
      loadingOverlay.innerHTML = `
        <div class="spinner"></div>
        <p>Error al cargar el modelo de IA</p>
        <p style="font-size:0.85rem; margin-top:10px;">Verifica tu conexión a internet</p>
      `;
    }
  }
}

function modelLoaded() {
  isModelLoaded = true;
  const loadingOverlay = document.getElementById("loadingOverlay");
  if (loadingOverlay) loadingOverlay.classList.add("hidden");
  
  updateStatus("✅ Modelo de IA cargado. Inicia la cámara para escanear.", "🎯");
  document.getElementById("startBtn").disabled = false;
  
  console.log("✅ MobileNet cargado correctamente");
  console.log("🌸 Base de datos cargada:", Object.keys(PLANTAS_DB).length, "plantas");
}

async function startCamera() {
  console.log("🔵 Intentando iniciar cámara...");
  console.log("📊 Estado actual:", {
    isModelLoaded,
    facingMode,
    videoElement: !!video
  });

  if (!isModelLoaded) {
    updateStatus("⏳ Esperando que el modelo se cargue...", "⚠️");
    alert("⏳ El modelo de IA aún se está cargando. Espera unos segundos e intenta de nuevo.");
    return;
  }

  // Verificar si el navegador soporta getUserMedia
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    updateStatus("❌ Tu navegador no soporta acceso a cámara", "⚠️");
    alert("❌ Tu navegador no soporta acceso a la cámara. Usa Chrome, Firefox, Safari o Edge actualizado.");
    return;
  }

  try {
    updateStatus("📹 Solicitando acceso a la cámara...", "⏳");
    console.log("🎥 Solicitando permisos de cámara con facingMode:", facingMode);
    
    // Intentar primero con facingMode específico
    let constraints = {
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    };

    console.log("📋 Constraints iniciales:", constraints);

    try {
      // Agregar timeout de 10 segundos para detectar si el usuario no responde
      const streamPromise = navigator.mediaDevices.getUserMedia(constraints);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('TIMEOUT: El usuario no respondió en 10 segundos')), 10000)
      );
      
      stream = await Promise.race([streamPromise, timeoutPromise]);
      console.log("✅ Stream obtenido con facingMode:", facingMode);
    } catch (firstError) {
      console.warn("⚠️ Error con facingMode específico:", firstError.name);
      console.log("⚠️ Mensaje:", firstError.message);
      
      // Si es timeout, mostrar mensaje específico
      if (firstError.message.includes('TIMEOUT')) {
        alert("⏰ TIEMPO AGOTADO\n\n" +
              "No respondiste al permiso de cámara a tiempo.\n\n" +
              "Por favor:\n" +
              "1. Mira la barra de direcciones (arriba)\n" +
              "2. Busca el ícono de cámara 🎥\n" +
              "3. Click en él y permite el acceso\n" +
              "4. Recarga la página (F5)\n" +
              "5. Intenta de nuevo");
        throw firstError;
      }
      
      console.log("🔄 Intentando sin facingMode...");
      
      // Si falla, intentar sin facingMode (cámara por defecto)
      constraints = {
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log("✅ Stream obtenido sin facingMode específico");
    }

    if (!stream) {
      throw new Error("No se pudo obtener el stream de la cámara");
    }

    console.log("📹 Stream tracks:", stream.getTracks());
    
    // Asignar stream al video
    video.srcObject = stream;
    console.log("✅ Stream asignado al elemento video");
    
    // Configurar video
    video.muted = true;
    video.playsInline = true;
    
    // Esperar a que el video esté listo
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => {
        console.log("✅ Metadata del video cargada");
        console.log("📐 Dimensiones:", video.videoWidth, "x", video.videoHeight);
        resolve();
      };
      
      video.onerror = (err) => {
        console.error("❌ Error en video element:", err);
        reject(err);
      };
      
      // Timeout de seguridad
      setTimeout(() => reject(new Error("Timeout esperando metadata")), 5000);
    });
    
    // Reproducir video
    try {
      await video.play();
      console.log("✅ Video reproduciendo");
    } catch (playError) {
      console.error("❌ Error al reproducir video:", playError);
      throw playError;
    }
    
    // Configurar canvas overlay
    canvasOverlay.width = video.videoWidth;
    canvasOverlay.height = video.videoHeight;
    console.log("✅ Canvas configurado:", canvasOverlay.width, "x", canvasOverlay.height);

    isCameraActive = true;
    updateStatus("✅ Cámara activa. Apunta a una flor y presiona 'Escanear'.", "📸");
    
    // Habilitar controles
    document.getElementById("scanBtn").disabled = false;
    document.getElementById("stopBtn").disabled = false;
    document.getElementById("startBtn").disabled = true;
    document.getElementById("switchBtn").disabled = false;
    document.getElementById("autoBtn").disabled = false;

    // Dibujar guía después de un pequeño delay
    setTimeout(() => {
      drawGuide();
      console.log("✅ Guía dibujada");
    }, 100);
    
    console.log("🎉 Cámara iniciada correctamente");
    
  } catch (err) {
    console.error("❌ ERROR COMPLETO:", err);
    console.error("❌ Error name:", err.name);
    console.error("❌ Error message:", err.message);
    
    updateStatus("❌ No se pudo acceder a la cámara", "⚠️");
    
    let errorMsg = "";
    
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      errorMsg = "❌ ACCESO DENEGADO\n\n" +
                 "Por favor:\n" +
                 "1. Permite el acceso a la cámara cuando el navegador lo solicite\n" +
                 "2. Verifica los permisos en la configuración del navegador\n" +
                 "3. Asegúrate de estar usando HTTPS o localhost";
    } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      errorMsg = "❌ NO SE ENCONTRÓ CÁMARA\n\n" +
                 "Verifica que:\n" +
                 "1. Tu dispositivo tiene una cámara\n" +
                 "2. La cámara no está siendo usada por otra aplicación\n" +
                 "3. Los drivers de la cámara están instalados";
    } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      errorMsg = "❌ CÁMARA NO DISPONIBLE\n\n" +
                 "La cámara puede estar:\n" +
                 "1. Siendo usada por otra aplicación\n" +
                 "2. Con problemas de hardware\n" +
                 "3. Bloqueada por el sistema";
    } else if (err.name === 'OverconstrainedError') {
      errorMsg = "❌ CONFIGURACIÓN NO SOPORTADA\n\n" +
                 "Tu cámara no soporta la configuración solicitada.\n" +
                 "Intentando con configuración básica...";
      
      // Reintentar con configuración mínima
      setTimeout(() => {
        console.log("🔄 Reintentando con configuración mínima...");
        startCameraBasic();
      }, 2000);
      return;
    } else {
      errorMsg = `❌ ERROR DESCONOCIDO\n\n${err.name}: ${err.message}\n\n` +
                 "Sugerencias:\n" +
                 "1. Recarga la página\n" +
                 "2. Usa HTTPS o localhost\n" +
                 "3. Prueba con otro navegador\n" +
                 "4. Verifica la consola del navegador (F12)";
    }
    
    alert(errorMsg);
  }
}

// Función auxiliar para intentar con configuración mínima
async function startCameraBasic() {
  try {
    console.log("🔄 Intentando con configuración básica...");
    
    const constraints = {
      audio: false,
      video: true // Configuración más simple posible
    };
    
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    
    await video.play();
    
    canvasOverlay.width = video.videoWidth;
    canvasOverlay.height = video.videoHeight;
    
    isCameraActive = true;
    updateStatus("✅ Cámara activa (modo básico)", "📸");
    
    document.getElementById("scanBtn").disabled = false;
    document.getElementById("stopBtn").disabled = false;
    document.getElementById("startBtn").disabled = true;
    document.getElementById("switchBtn").disabled = false;
    document.getElementById("autoBtn").disabled = false;
    
    setTimeout(() => drawGuide(), 100);
    
    console.log("✅ Cámara iniciada en modo básico");
    
  } catch (err) {
    console.error("❌ Error incluso con configuración básica:", err);
    updateStatus("❌ No se pudo iniciar la cámara", "⚠️");
    alert("❌ No se pudo acceder a la cámara incluso con configuración básica.\n\n" +
          "Verifica que tu navegador tenga permisos para acceder a la cámara.");
  }
}

function stopCamera() {
  if (autoIntervalId) {
    clearInterval(autoIntervalId);
    autoIntervalId = null;
    autoScan = false;
    document.getElementById("autoBtn").textContent = "🔁 Auto: OFF";
  }

  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  video.pause();
  video.srcObject = null;
  overlayCtx.clearRect(0, 0, canvasOverlay.width, canvasOverlay.height);

  isCameraActive = false;
  updateStatus("ℹ️ Cámara detenida. Listo para reiniciar.", "🔴");

  document.getElementById("scanBtn").disabled = true;
  document.getElementById("stopBtn").disabled = true;
  document.getElementById("startBtn").disabled = false;
  document.getElementById("switchBtn").disabled = true;
  document.getElementById("autoBtn").disabled = true;
}

async function switchCamera() {
  facingMode = facingMode === "environment" ? "user" : "environment";
  updateStatus("🔄 Cambiando cámara...", "⏳");
  
  stopCamera();
  setTimeout(() => {
    startCamera();
  }, 500);
}

async function scanOnce() {
  if (!classifier || !video || video.readyState < 2) {
    updateStatus("⚠️ Modelo o video no listos. Espera un momento.", "⏳");
    return;
  }

  if (!isCameraActive) {
    updateStatus("⚠️ Inicia la cámara primero.", "📹");
    return;
  }

  drawGuide(true);
  updateStatus("🔍 Analizando flor con IA...", "🤖");
  
  const scanBtn = document.getElementById("scanBtn");
  scanBtn.disabled = true;
  scanBtn.textContent = "⏳ Analizando...";

  try {
    classifier.classify(video, (error, results) => {
      scanBtn.disabled = false;
      scanBtn.textContent = "📷 Escanear Flor";
      
      if (error) {
        console.error("Error en clasificación:", error);
        updateStatus("❌ Error al analizar. Intenta de nuevo.", "⚠️");
        return;
      }

      gotResult(error, results);
    });
  } catch (error) {
    console.error("Error en scan:", error);
    updateStatus("❌ Error al escanear. Intenta de nuevo.", "⚠️");
    scanBtn.disabled = false;
    scanBtn.textContent = "📷 Escanear Flor";
  }
}

function gotResult(err, results) {
  if (err) {
    console.error("Error en clasificación:", err);
    updateStatus("❌ Error en análisis. Intenta de nuevo.", "⚠️");
    return;
  }

  if (!results || results.length === 0) {
    updateStatus("⚠️ No se detectó ningún objeto. Intenta de nuevo.", "🔍");
    return;
  }

  const topResult = results[0];
  let label = topResult.label.split(',')[0].trim();
  
  // 🌸 BUSCAR EN LA BASE DE DATOS
  const plantaEncontrada = buscarPlantaEnDB(label);
  
  if (plantaEncontrada) {
    // ✅ Se encontró la planta en nuestra BD
    console.log("✅ Planta identificada:", plantaEncontrada.nombre);
    
    lastResult = {
      label: plantaEncontrada.nombre,
      nombreCientifico: plantaEncontrada.nombreCientifico,
      descripcion: plantaEncontrada.descripcion,
      cuidados: plantaEncontrada.cuidados,
      confidence: topResult.confidence,
      timestamp: new Date().toISOString(),
      imagen: plantaEncontrada.imagen,
      esPlantaConocida: true,
      labelOriginal: label
    };
    
    updateStatus(`✅ ${plantaEncontrada.nombre} identificada correctamente! 🌸`, "🎉");
  } else {
    // ⚠️ No se encontró en la BD, usar resultado de MobileNet
    console.log("⚠️ Planta no encontrada en BD. Resultado MobileNet:", label);
    
    lastResult = {
      label: label,
      confidence: topResult.confidence,
      timestamp: new Date().toISOString(),
      esPlantaConocida: false,
      labelOriginal: label
    };
    
    updateStatus(`⚠️ Detectado: ${label}. No está en nuestra base de datos.`, "🔍");
  }

  displayResult(lastResult);
  
  const snapshot = captureSnapshot();
  const resultImage = document.getElementById("resultImage");
  resultImage.src = snapshot;
  resultImage.classList.add("visible");
  
  const placeholder = document.querySelector(".image-placeholder");
  if (placeholder) placeholder.style.display = "none";
  
  lastResult.captura = snapshot;

  document.getElementById("saveBtn").disabled = false;
  document.getElementById("searchBtn").disabled = false;
}

function displayResult(result) {
  const labelEl = document.getElementById("resultLabel");
  const confidenceEl = document.getElementById("resultConfidence");
  const confidenceFill = document.getElementById("confidenceFill");
  
  if (result.esPlantaConocida) {
    // Mostrar información completa de la planta
    labelEl.innerHTML = `
      <div style="margin-bottom: 10px;">
        <div style="font-size: 1.5rem; font-weight: 800; color: #10b981; margin-bottom: 5px;">
          🌸 ${result.label}
        </div>
        <div style="font-size: 0.9rem; color: #6b7280; font-style: italic;">
          ${result.nombreCientifico}
        </div>
      </div>
      
      <div style="margin-top: 15px; padding: 12px; background: rgba(16,185,129,0.05); border-radius: 10px; text-align: left;">
        <div style="font-size: 0.85rem; color: #374151; line-height: 1.6; margin-bottom: 10px;">
          <strong>📖 Descripción:</strong><br/>
          ${result.descripcion}
        </div>
        <div style="font-size: 0.85rem; color: #374151; line-height: 1.6;">
          <strong>🌱 Cuidados:</strong><br/>
          ${result.cuidados}
        </div>
      </div>
      
      ${result.imagen ? `
        <div style="margin-top: 15px;">
          <img src="${result.imagen}" 
               alt="${result.label}" 
               style="width: 100%; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.1);"
               onerror="this.style.display='none'"/>
        </div>
      ` : ''}
    `;
  } else {
    // Planta no encontrada en BD
    labelEl.innerHTML = `
      <div style="font-size: 1.3rem; font-weight: 800; color: #6b7280;">
        ${result.label}
      </div>
      <div style="margin-top: 10px; padding: 10px; background: rgba(245,158,11,0.1); border-radius: 8px; font-size: 0.85rem; color: #92400e;">
        ⚠️ Esta planta no está en nuestra base de datos de 10 flores principales.
      </div>
    `;
  }
  
  // Confianza
  const percentage = (result.confidence * 100).toFixed(1);
  confidenceEl.textContent = `${percentage}%`;
  
  setTimeout(() => {
    confidenceFill.style.width = `${percentage}%`;
  }, 100);
  
  if (result.confidence > 0.7) {
    confidenceFill.style.background = "linear-gradient(90deg, #4ade80 0%, #22c55e 100%)";
  } else if (result.confidence > 0.4) {
    confidenceFill.style.background = "linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%)";
  } else {
    confidenceFill.style.background = "linear-gradient(90deg, #f87171 0%, #ef4444 100%)";
  }
}

function drawGuide(pulse = false) {
  if (!overlayCtx || !canvasOverlay.width || !canvasOverlay.height) {
    console.warn("⚠️ Canvas no está listo para dibujar guía");
    return;
  }

  const w = canvasOverlay.width;
  const h = canvasOverlay.height;
  
  overlayCtx.clearRect(0, 0, w, h);

  const pad = Math.min(w, h) * 0.1;
  const boxW = w - pad * 2;
  const boxH = h - pad * 2;

  overlayCtx.strokeStyle = pulse ? "rgba(16,185,129,0.9)" : "rgba(16,185,129,0.6)";
  overlayCtx.lineWidth = pulse ? 8 : 6;
  overlayCtx.setLineDash([12, 8]);
  overlayCtx.strokeRect(pad, pad, boxW, boxH);
  
  const cornerLen = 30;
  overlayCtx.strokeStyle = pulse ? "rgba(16,185,129,1)" : "rgba(16,185,129,0.8)";
  overlayCtx.lineWidth = 4;
  overlayCtx.setLineDash([]);
  
  // Esquinas
  overlayCtx.beginPath();
  overlayCtx.moveTo(pad, pad + cornerLen);
  overlayCtx.lineTo(pad, pad);
  overlayCtx.lineTo(pad + cornerLen, pad);
  overlayCtx.stroke();
  
  overlayCtx.beginPath();
  overlayCtx.moveTo(pad + boxW - cornerLen, pad);
  overlayCtx.lineTo(pad + boxW, pad);
  overlayCtx.lineTo(pad + boxW, pad + cornerLen);
  overlayCtx.stroke();
  
  overlayCtx.beginPath();
  overlayCtx.moveTo(pad, pad + boxH - cornerLen);
  overlayCtx.lineTo(pad, pad + boxH);
  overlayCtx.lineTo(pad + cornerLen, pad + boxH);
  overlayCtx.stroke();
  
  overlayCtx.beginPath();
  overlayCtx.moveTo(pad + boxW - cornerLen, pad + boxH);
  overlayCtx.lineTo(pad + boxW, pad + boxH);
  overlayCtx.lineTo(pad + boxW, pad + boxH - cornerLen);
  overlayCtx.stroke();

  overlayCtx.font = "bold 18px Arial";
  overlayCtx.fillStyle = "rgba(255,255,255,0.9)";
  overlayCtx.textAlign = "center";
  overlayCtx.shadowColor = "rgba(0,0,0,0.8)";
  overlayCtx.shadowBlur = 10;
  overlayCtx.fillText("Centra la flor aquí", w / 2, pad - 15);
  overlayCtx.shadowBlur = 0;
}

function captureSnapshot() {
  const temp = document.createElement("canvas");
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  
  const targetRatio = 4/3;
  let sx = 0, sy = 0, sw = vw, sh = vh;
  const currentRatio = vw / vh;

  if (currentRatio > targetRatio) {
    sw = Math.round(vh * targetRatio);
    sx = Math.round((vw - sw) / 2);
  } else {
    sh = Math.round(vw / targetRatio);
    sy = Math.round((vh - sh) / 2);
  }

  temp.width = 800;
  temp.height = Math.round(800 / targetRatio);
  
  const tctx = temp.getContext("2d");
  tctx.translate(temp.width, 0);
  tctx.scale(-1, 1);
  tctx.drawImage(video, sx, sy, sw, sh, 0, 0, temp.width, temp.height);
  
  return temp.toDataURL("image/jpeg", 0.92);
}

function saveResult() {
  if (!lastResult) {
    alert("No hay ningún resultado para guardar.");
    return;
  }

  const data = {
    nombre: lastResult.label,
    nombreCientifico: lastResult.nombreCientifico || "N/A",
    descripcion: lastResult.descripcion || "N/A",
    cuidados: lastResult.cuidados || "N/A",
    confianza: (lastResult.confidence * 100).toFixed(1) + "%",
    fecha: new Date(lastResult.timestamp).toLocaleString("es-MX"),
    esPlantaConocida: lastResult.esPlantaConocida,
    capturaDataURL: lastResult.captura
  };

  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement("a");
  a.href = url;
  
  const safeLabel = lastResult.label
    .replace(/[^a-z0-9\-_, ]/gi, "_")
    .slice(0, 30);
  a.download = `roccoflower_${safeLabel}_${Date.now()}.json`;
  
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  updateStatus("💾 Resultado guardado exitosamente.", "✅");
}

function openImageSearch() {
  if (!lastResult) {
    alert("No hay ningún resultado para buscar.");
    return;
  }

  const query = encodeURIComponent(lastResult.label);
  const url = `https://www.google.com/search?tbm=isch&q=${query}+flower`;
  window.open(url, "_blank");
  
  updateStatus("🔎 Abriendo búsqueda de imágenes...", "🌐");
}

function toggleAuto() {
  autoScan = !autoScan;
  const btn = document.getElementById("autoBtn");

  if (autoScan) {
    btn.textContent = "🔁 Auto: ON";
    btn.style.background = "linear-gradient(135deg, #4ade80 0%, #22c55e 100%)";
    btn.style.color = "white";
    
    updateStatus("🔄 Modo automático activado. Escaneando cada 3 segundos.", "🤖");
    
    autoIntervalId = setInterval(() => {
      if (isCameraActive && isModelLoaded) {
        scanOnce();
      }
    }, 3000);
  } else {
    btn.textContent = "🔁 Auto: OFF";
    btn.style.background = "";
    btn.style.color = "";
    
    if (autoIntervalId) {
      clearInterval(autoIntervalId);
      autoIntervalId = null;
    }
    
    updateStatus("⏸️ Modo automático desactivado.", "🔴");
  }
}

console.log("%c🌸 Roccoflower v3.0", "font-size:20px; color:#10b981; font-weight:bold");
console.log("%cSistema de reconocimiento con Base de Datos", "font-size:12px; color:#6b7280");
console.log("%cPlantas disponibles:", "font-size:10px; color:#999", Object.keys(PLANTAS_DB));