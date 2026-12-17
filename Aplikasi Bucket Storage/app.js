const STORAGE_KEY = "edu_bucket_storage_v1";
const ALLOWED_EXT = [".pdf", ".docx", ".xlsx", ".jpg", ".jpeg"];

const defaultData = {
  activeBucket: "bucket-akademik",
  activeFolder: "",
  buckets: {
    "bucket-akademik": {
      fungsi: "Penyimpanan data mahasiswa",
      folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
      files: []
    },
    "bucket-dosen": {
      fungsi: "Penyimpanan data dosen",
      folders: ["Data_Dosen", "RPS", "Materi_Pengajaran"],
      files: []
    },
    "bucket-materi": {
      fungsi: "Penyimpanan materi perkuliahan",
      folders: ["Semester_1", "Semester_2"],
      files: []
    },
    "bucket-administrasi": {
      fungsi: "Dokumen administrasi",
      folders: ["Surat_Keputusan", "Keuangan"],
      files: []
    },
    "bucket-arsip": {
      fungsi: "Penyimpanan arsip akademik",
      folders: ["Arsip_Tahunan"],
      files: []
    }
  }
};

let state = loadState();

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      return structuredClone(defaultData);
    }
  }
  return structuredClone(defaultData);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function isAllowedFile(fileName) {
  const lower = fileName.toLowerCase();
  return ALLOWED_EXT.some((ext) => lower.endsWith(ext));
}

function render() {
  renderBuckets();
  renderHeader();
  renderFolders();
  renderItems();
  renderSummary();
}

function renderBuckets() {
  const list = document.getElementById("bucketList");
  list.innerHTML = "";

  Object.keys(state.buckets).forEach((bucketName) => {
    const bucket = state.buckets[bucketName];
    const totalSize = bucket.files.reduce((sum, f) => sum + (f.size || 0), 0);

    const li = document.createElement("li");
    li.className = `bucket-item ${state.activeBucket === bucketName ? "active" : ""}`;
    li.innerHTML = `
      <span>${bucketName}</span>
      <span>${formatBytes(totalSize)}</span>
    `;
    li.onclick = () => {
      state.activeBucket = bucketName;
      state.activeFolder = "";
      saveState();
      render();
    };
    list.appendChild(li);
  });
}

function renderHeader() {
  const folderPart = state.activeFolder ? `${state.activeFolder}/` : "";
  const pathText = `${state.activeBucket}/${folderPart}`;
  document.getElementById("breadcrumb").textContent = pathText;
  document.getElementById("dropTargetLabel").textContent = pathText;
}

function renderFolders() {
  const bar = document.getElementById("folderBar");
  bar.innerHTML = "";

  const bucket = state.buckets[state.activeBucket];
  if (!bucket) return;

  const rootChip = document.createElement("button");
  rootChip.className = `folder-chip ${state.activeFolder === "" ? "active" : ""}`;
  rootChip.textContent = "/ (Root Bucket)";
  rootChip.onclick = () => {
    state.activeFolder = "";
    saveState();
    render();
  };
  bar.appendChild(rootChip);

  bucket.folders.forEach((folder) => {
    const chip = document.createElement("button");
    chip.className = `folder-chip ${state.activeFolder === folder ? "active" : ""}`;
    chip.textContent = `📁 ${folder}`;
    chip.onclick = () => {
      state.activeFolder = folder;
      saveState();
      render();
    };
    bar.appendChild(chip);
  });
}

function renderItems() {
  const container = document.getElementById("itemsContainer");
  const keyword = document.getElementById("searchInput").value.trim().toLowerCase();
  const bucket = state.buckets[state.activeBucket];

  if (!bucket) {
    container.innerHTML = `<div class="empty-state">Tidak ada bucket yang dipilih.</div>`;
    return;
  }

  let matchedFiles = bucket.files;

  // Jika sedang mengetik di pencarian, cari di seluruh folder dalam bucket aktif
  if (keyword) {
    matchedFiles = matchedFiles.filter((f) =>
      f.name.toLowerCase().includes(keyword) ||
      (f.folder && f.folder.toLowerCase().includes(keyword))
    );
  } else if (state.activeFolder) {
    matchedFiles = matchedFiles.filter((f) => f.folder === state.activeFolder);
  }

  if (matchedFiles.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Folder atau hasil pencarian kosong. Unggah file (PDF, DOCX, XLSX, JPG) atau buat folder baru.
      </div>
    `;
    return;
  }

  container.innerHTML = "";
  matchedFiles.forEach((file) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div>
        <div class="card-title">📄 ${file.name}</div>
        <div class="card-meta">Folder: ${file.folder || "Root"} • ${formatBytes(file.size)}</div>
      </div>
      <div class="card-actions">
        <button class="btn btn-outline" onclick="previewFile('${file.id}')">Lihat</button>
        <button class="btn btn-danger" onclick="deleteFile('${file.id}')">Hapus</button>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderSummary() {
  const bucketNames = Object.keys(state.buckets);
  let totalAll = 0;
  bucketNames.forEach((name) => {
    totalAll += state.buckets[name].files.reduce((sum, f) => sum + (f.size || 0), 0);
  });
  document.getElementById("storageSummary").textContent =
    `Total terpakai: ${formatBytes(totalAll)} di ${bucketNames.length} bucket`;
}

function handleFilesUpload(fileList) {
  const bucket = state.buckets[state.activeBucket];
  if (!bucket) return;

  Array.from(fileList).forEach((file) => {
    if (!isAllowedFile(file.name)) {
      alert(`Format file "${file.name}" tidak diizinkan. Gunakan PDF, DOCX, XLSX, atau JPG.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      bucket.files.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        folder: state.activeFolder || "Root",
        dataUrl: reader.result
      });
      saveState();
      render();
    };
    reader.readAsDataURL(file);
  });
}

window.previewFile = function (fileId) {
  const bucket = state.buckets[state.activeBucket];
  const file = bucket.files.find((f) => f.id === fileId);
  if (!file || !file.dataUrl) return;
  const win = window.open();
  if (win) {
    win.document.write(`<iframe src="${file.dataUrl}" style="width:100%;height:100%;border:none;"></iframe>`);
  }
};

window.deleteFile = function (fileId) {
  const bucket = state.buckets[state.activeBucket];
  bucket.files = bucket.files.filter((f) => f.id !== fileId);
  saveState();
  render();
};

document.getElementById("btnCreateBucket").onclick = () => {
  const rawName = prompt("Masukkan nama bucket baru (contoh: bucket-tambahan):");
  if (!rawName) return;
  const cleanName = rawName.trim().toLowerCase().replace(/\s+/g, "-");
  if (!cleanName || state.buckets[cleanName]) {
    alert("Nama bucket tidak valid atau sudah ada.");
    return;
  }
  state.buckets[cleanName] = {
    fungsi: "Bucket tambahan",
    folders: ["Umum"],
    files: []
  };
  state.activeBucket = cleanName;
  state.activeFolder = "";
  saveState();
  render();
};

document.getElementById("btnDeleteBucket").onclick = () => {
  const names = Object.keys(state.buckets);
  if (names.length <= 1) {
    alert("Minimal harus ada 1 bucket tersisa.");
    return;
  }
  if (!confirm(`Hapus bucket "${state.activeBucket}" beserta isinya?`)) return;
  delete state.buckets[state.activeBucket];
  state.activeBucket = Object.keys(state.buckets)[0];
  state.activeFolder = "";
  saveState();
  render();
};

document.getElementById("btnNewFolder").onclick = () => {
  const folderName = prompt("Masukkan nama folder baru (contoh: Data_Mahasiswa):");
  if (!folderName) return;
  const cleanFolder = folderName.trim().replace(/\s+/g, "_");
  const bucket = state.buckets[state.activeBucket];
  if (!cleanFolder || bucket.folders.includes(cleanFolder)) {
    alert("Nama folder tidak valid atau sudah ada.");
    return;
  }
  bucket.folders.push(cleanFolder);
  state.activeFolder = cleanFolder;
  saveState();
  render();
};

document.getElementById("btnUploadFile").onclick = () => {
  document.getElementById("fileInput").click();
};

document.getElementById("fileInput").onchange = (e) => {
  if (e.target.files.length > 0) {
    handleFilesUpload(e.target.files);
    e.target.value = "";
  }
};

document.getElementById("searchInput").oninput = () => {
  renderItems();
};

const dropZone = document.getElementById("dropZone");
dropZone.ondragover = (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
};
dropZone.ondragleave = () => {
  dropZone.classList.remove("dragover");
};
dropZone.ondrop = (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  if (e.dataTransfer.files.length > 0) {
    handleFilesUpload(e.dataTransfer.files);
  }
};

render();