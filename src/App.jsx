import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, FileText, Clock, Users, AlertTriangle, 
  Edit3, Bot, Trash2, Download, Search, Calendar, 
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Rocket,
  CheckCircle2
} from 'lucide-react';

// ==========================================
// PENGATURAN INTEGRASI GOOGLE APPS SCRIPT
// ==========================================
// Masukkan URL Web App hasil deploy Google Apps Script Anda ke sini.
// Jika kosong, aplikasi akan berjalan menggunakan Mock Data (Mode Demo).
const GAS_URL = "https://script.google.com/macros/s/AKfycbzYHyAafIybawB8Svq_uLdohDCLVhIE6Ozdk382zwVoIKp29BsVpvxUcTSgB0qrIZm7eQ/exec"; 

export default function App() {
  const [activeTab, setActiveTab] = useState('manual');
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });

  // Data State
  const [kegiatan, setKegiatan] = useState([]);
  const [kelas, setKelas] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [presensi, setPresensi] = useState([]);

  // Form State
  const [formData, setFormData] = useState({
    kegiatan: '',
    kelas: '',
    petugas: '',
    nisManual: '',
    nisOtomatis: ''
  });

  // Filter & Pagination State
  const [filters, setFilters] = useState({
    search: '', tanggal: '', kegiatan: '', kelas: '', status: ''
  });
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Manual Tab State (NEW)
  const [cariSiswaManual, setCariSiswaManual] = useState('');
  const [itemsPerPageManual, setItemsPerPageManual] = useState(20);
  const [currentPageManual, setCurrentPageManual] = useState(1);

  // Initialize Data (Mock or Fetch from GAS)
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      if (GAS_URL) {
        try {
          const res = await fetch(`${GAS_URL}?action=getInitialData`);
          const data = await res.json();
          if(data.status === 'success'){
            setKegiatan(data.data.kegiatan || []);
            setKelas(data.data.kelas || []);
            setSiswa(data.data.siswa || []);
            setPresensi(data.data.presensi || []);
          }
        } catch (error) {
          console.error("Gagal mengambil data dari GAS:", error);
          loadMockData(); // Fallback
        }
      } else {
        loadMockData();
      }
      setLoading(false);
    };
    fetchInitialData();
  }, []);

  const loadMockData = () => {
    setKegiatan([{ "Nama Kegiatan": "Kehadiran" }, { "Nama Kegiatan": "Literasi" }, { "Nama Kegiatan": "Shalat Dhuha" }]);
    setKelas([{ "Nama Kelas": "X IPA 1" }, { "Nama Kelas": "X IPA 2" }, { "Nama Kelas": "XI IPS 1" }]);
    setSiswa([
      { NIS: "250001", "Nama Siswa": "Budi Santoso", Kelas: "X IPA 1", JK: "L", Agama: "Islam" },
      { NIS: "250002", "Nama Siswa": "Siti Aminah", Kelas: "X IPA 1", JK: "P", Agama: "Islam" },
      { NIS: "250003", "Nama Siswa": "Agus Setiawan", Kelas: "XI IPS 1", JK: "L", Agama: "Kristen" },
    ]);
    setPresensi([
      { ID: "PR-1", Tanggal: "2023-10-25", Waktu: "15:00", Kegiatan: "Pramuka", Kelas: "X IPA 1", NIS: "250001", "Nama Siswa": "Budi Santoso", JK: "L", Agama: "Islam", Status: "Hadir", Keterangan: "-", Petugas: "Admin" }
    ]);
  };

  const showNotif = (message, type = 'success') => {
    setNotification({ show: true, message, type });
    setTimeout(() => setNotification({ show: false, message: '', type: '' }), 3000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };

  // Submit Presensi Manual Per Siswa (Langsung Simpan dari Tabel)
  const handlePresensiSiswa = async (siswaObj, status) => {
    if (!formData.kegiatan || !formData.petugas) {
      showNotif("Jenis Kegiatan dan Nama Petugas harus diisi terlebih dahulu!", "error");
      return;
    }

    const today = new Date();
    const tgl = today.toISOString().split('T')[0];
    const waktu = today.toTimeString().split(' ')[0].substring(0, 5);

    const record = {
      tanggal: tgl, waktu: waktu, kegiatan: formData.kegiatan,
      kelas: siswaObj.Kelas, nis: siswaObj.NIS, nama: siswaObj["Nama Siswa"],
      jk: siswaObj.JK, agama: siswaObj.Agama, status: status, keterangan: "-", petugas: formData.petugas
    };

    // Optimistic UI update
    setPresensi(prev => [{...record, ID: `PR-${Date.now()}-${Math.random()}`}, ...prev]);
    showNotif(`Berhasil: ${siswaObj["Nama Siswa"]} - ${status}`);

    if (GAS_URL) {
      try {
        await fetch(GAS_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ action: "savePresensi", data: [record] })
        });
      } catch (error) {
        console.error("Gagal menyimpan ke server", error);
      }
    }
  };

  // Submit Presensi (Untuk mode otomatis)
  const processPresensi = async (type) => {
    if (!formData.kegiatan || !formData.petugas) {
      showNotif("Kegiatan dan Nama Petugas harus diisi!", "error");
      return;
    }

    let recordsToSave = [];
    const today = new Date();
    const tgl = today.toISOString().split('T')[0];
    const waktu = today.toTimeString().split(' ')[0].substring(0, 5);

    if (type === 'manual') {
      if (!formData.nisManual) { showNotif("Pilih siswa terlebih dahulu!", "error"); return; }
      const selectedSiswa = siswa.find(s => 
        String(s.NIS) === String(formData.nisManual) || 
        String(s["Nama Siswa"]).toLowerCase() === String(formData.nisManual).toLowerCase()
      );
      if (!selectedSiswa) { showNotif("Siswa tidak ditemukan!", "error"); return; }

      recordsToSave.push({
        tanggal: tgl, waktu: waktu, kegiatan: formData.kegiatan,
        kelas: selectedSiswa.Kelas, nis: selectedSiswa.NIS, nama: selectedSiswa["Nama Siswa"],
        jk: selectedSiswa.JK, agama: selectedSiswa.Agama, status: "Hadir", keterangan: "-", petugas: formData.petugas
      });
    } else {
      if (!formData.nisOtomatis) { showNotif("Input NIS tidak boleh kosong!", "error"); return; }
      const nisList = formData.nisOtomatis.split(/[\n,]+/).map(n => n.trim()).filter(n => n);
      
      nisList.forEach(nisInput => {
        const found = siswa.find(s => String(s.NIS) === String(nisInput));
        if (found) {
          recordsToSave.push({
            tanggal: tgl, waktu: waktu, kegiatan: formData.kegiatan,
            kelas: found.Kelas, nis: found.NIS, nama: found["Nama Siswa"],
            jk: found.JK, agama: found.Agama, status: "Hadir", keterangan: "-", petugas: formData.petugas
          });
        }
      });
      if (recordsToSave.length === 0) { showNotif("Tidak ada NIS yang valid ditemukan!", "error"); return; }
    }

    if (GAS_URL) {
      setLoading(true);
      try {
        await fetch(GAS_URL, {
          method: 'POST',
          mode: 'no-cors', // Standard bypass for GAS CORS from random domains
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ action: "savePresensi", data: recordsToSave })
        });
        // Optimistic UI update
        setPresensi(prev => [...prev, ...recordsToSave]);
        showNotif(`${recordsToSave.length} Data presensi berhasil disimpan!`);
      } catch (error) {
        showNotif("Gagal menyimpan ke server", "error");
      }
      setLoading(false);
    } else {
      // Mock Saving
      setPresensi(prev => [...recordsToSave.map(r => ({...r, ID: `PR-MOCK-${Date.now()}-${Math.random()}`})), ...prev]);
      showNotif(`${recordsToSave.length} Data presensi berhasil disimulasikan (Mock Mode)!`);
    }

    // Reset specific inputs
    if (type === 'manual') setFormData(prev => ({...prev, nisManual: ''}));
    if (type === 'otomatis') setFormData(prev => ({...prev, nisOtomatis: ''}));
  };

  // Stats Calculation
  const stats = useMemo(() => {
    const total = presensi.length;
    const uniqueKgt = new Set(presensi.map(p => String(p.Kegiatan || p.kegiatan || ''))).size;
    const uniqueSiswa = new Set(presensi.map(p => String(p.NIS || p.nis || ''))).size;
    return { total, kegiatan: uniqueKgt, unik: uniqueSiswa, belum: Math.max(0, siswa.length - uniqueSiswa) };
  }, [presensi, siswa]);

  // Filtered Presensi
  const filteredPresensi = useMemo(() => {
    return presensi.filter(p => {
      const searchTerm = String(filters.search || '').toLowerCase();
      const pNis = String(p.NIS || p.nis || '').toLowerCase();
      const pNama = String(p["Nama Siswa"] || p.nama || '').toLowerCase();
      
      const matchSearch = pNis.includes(searchTerm) || pNama.includes(searchTerm);
      const matchTgl = filters.tanggal ? String(p.Tanggal || p.tanggal || '') === String(filters.tanggal) : true;
      const matchKgt = filters.kegiatan ? String(p.Kegiatan || p.kegiatan || '') === String(filters.kegiatan) : true;
      const matchKls = filters.kelas ? String(p.Kelas || p.kelas || '') === String(filters.kelas) : true;
      
      return matchSearch && matchTgl && matchKgt && matchKls;
    });
  }, [presensi, filters]);

  // Filtered Manual Siswa (Untuk Tabel Presensi Manual)
  const filteredSiswaManual = useMemo(() => {
    return siswa.filter(s => {
      const matchKelas = !formData.kelas || formData.kelas === "Semua Kelas" ? true : String(s.Kelas || '') === String(formData.kelas);
      const searchLower = String(cariSiswaManual || '').toLowerCase();
      const sNama = String(s["Nama Siswa"] || '').toLowerCase();
      const sNis = String(s.NIS || '').toLowerCase();
      
      const matchSearch = sNama.includes(searchLower) || sNis.includes(searchLower);
      return matchKelas && matchSearch;
    });
  }, [siswa, formData.kelas, cariSiswaManual]);

  const totalPagesManual = Math.ceil(filteredSiswaManual.length / itemsPerPageManual) || 1;
  const paginatedSiswaManual = filteredSiswaManual.slice((currentPageManual - 1) * itemsPerPageManual, currentPageManual * itemsPerPageManual);

  // Pagination
  const totalPages = Math.ceil(filteredPresensi.length / itemsPerPage) || 1;
  const paginatedPresensi = filteredPresensi.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Fungsi untuk merender tombol status secara dinamis berdasarkan jenis kegiatan
  const renderStatusButtons = (row) => {
    const kgt = String(formData.kegiatan || '').toLowerCase();
    
    if (kgt.includes('literasi')) {
      return (
        <>
          <button onClick={() => handlePresensiSiswa(row, 'Literasi')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-teal-500 hover:bg-teal-600 transition shadow-sm">Literasi</button>
          <button onClick={() => handlePresensiSiswa(row, 'Izin')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-yellow-500 hover:bg-yellow-600 transition shadow-sm">Izin</button>
          <button onClick={() => handlePresensiSiswa(row, 'Sakit')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-orange-500 hover:bg-orange-600 transition shadow-sm">Sakit</button>
          <button onClick={() => handlePresensiSiswa(row, 'Tidak Hadir')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-red-500 hover:bg-red-600 transition shadow-sm">Tidak Hadir</button>
          <button onClick={() => handlePresensiSiswa(row, 'Tidak Literasi')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-red-700 hover:bg-red-800 transition shadow-sm">Tidak Literasi</button>
          <button onClick={() => handlePresensiSiswa(row, 'Terlambat')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-amber-500 hover:bg-amber-600 transition shadow-sm">Terlambat</button>
        </>
      );
    } else if (kgt.includes('kehadiran') || kgt === '') {
      return (
        <>
          <button onClick={() => handlePresensiSiswa(row, 'Hadir')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-green-500 hover:bg-green-600 transition shadow-sm">Hadir</button>
          <button onClick={() => handlePresensiSiswa(row, 'Izin')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-yellow-500 hover:bg-yellow-600 transition shadow-sm">Izin</button>
          <button onClick={() => handlePresensiSiswa(row, 'Sakit')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-orange-500 hover:bg-orange-600 transition shadow-sm">Sakit</button>
          <button onClick={() => handlePresensiSiswa(row, 'Tidak Hadir')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-red-500 hover:bg-red-600 transition shadow-sm">Tidak Hadir</button>
        </>
      );
    } else {
      // Default: Shalat Dhuha, Pramuka, dll
      return (
        <>
          <button onClick={() => handlePresensiSiswa(row, 'Shalat')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-blue-500 hover:bg-blue-600 transition shadow-sm">Shalat</button>
          <button onClick={() => handlePresensiSiswa(row, 'Izin')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-yellow-500 hover:bg-yellow-600 transition shadow-sm">Izin</button>
          <button onClick={() => handlePresensiSiswa(row, 'Sakit')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-orange-500 hover:bg-orange-600 transition shadow-sm">Sakit</button>
          <button onClick={() => handlePresensiSiswa(row, 'Tidak Hadir')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-red-500 hover:bg-red-600 transition shadow-sm">Tidak Hadir</button>
          <button onClick={() => handlePresensiSiswa(row, 'Tidak Shalat')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-red-600 hover:bg-red-700 transition shadow-sm">Tidak Shalat</button>
          <button onClick={() => handlePresensiSiswa(row, 'Terlambat')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-amber-500 hover:bg-amber-600 transition shadow-sm">Terlambat</button>
          <button onClick={() => handlePresensiSiswa(row, 'Haid')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-pink-500 hover:bg-pink-600 transition shadow-sm">Haid</button>
          <button onClick={() => handlePresensiSiswa(row, 'Belum Mandi Wajib')} className="px-2 py-1 text-[10px] rounded font-bold text-white bg-purple-500 hover:bg-purple-600 transition shadow-sm">Belum Mandi Wajib</button>
        </>
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 pb-10">
      {/* Toast Notification */}
      {notification.show && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded shadow-lg text-white font-medium flex items-center gap-2 ${notification.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`}>
          <CheckCircle2 size={20} /> {notification.message}
        </div>
      )}

      {/* Header */}
      <header className="bg-violet-600 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Presensi Kegiatan Peserta Didik</h1>
            <p className="text-violet-200 text-sm mt-1">Sistem Pencatatan Kehadiran Siswa</p>
          </div>
          <button className="bg-violet-500 hover:bg-violet-400 text-white px-4 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 shadow-sm border border-violet-400">
            <BookOpen size={16} /> Panduan Penggunaan
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
        
        {/* Dashboard Statistik */}
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2 mb-4">
            <span className="text-xl">📊</span> Dashboard Statistik
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard icon={<FileText size={24} className="text-blue-500" />} title="Total Presensi" value={stats.total} color="border-blue-500" />
            <StatCard icon={<Clock size={24} className="text-green-500" />} title="Total Kegiatan" value={stats.kegiatan} color="border-green-500" />
            <StatCard icon={<Users size={24} className="text-purple-500" />} title="Peserta Unik" value={stats.unik} color="border-purple-500" />
            <StatCard icon={<AlertTriangle size={24} className="text-yellow-500" />} title="Belum Presensi" value={stats.belum} color="border-yellow-500" />
          </div>
        </div>

        {/* Detail per Kegiatan */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <h3 className="font-bold flex items-center gap-2 mb-6">
            <span className="text-slate-400">💠💠💠💠💠</span> Detail per Kegiatan
          </h3>
          {stats.total === 0 ? (
            <div className="text-center text-slate-400 py-8 text-sm">Belum ada data presensi</div>
          ) : (
            <div className="text-sm text-slate-600">Total data tercatat: {stats.total}</div>
          )}
        </div>

        {/* Form Presensi */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="text-xl">✍️</span> Form Presensi
            </h2>
          </div>
          
          <div className="px-6 pt-4">
            <div className="flex border-b border-slate-200">
              <button 
                onClick={() => setActiveTab('manual')}
                className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'manual' ? 'border-violet-600 text-violet-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
              >
                <Edit3 size={16} /> Presensi Manual
              </button>
              <button 
                onClick={() => setActiveTab('otomatis')}
                className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'otomatis' ? 'border-violet-600 text-violet-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
              >
                <Bot size={16} /> Presensi Otomatis
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {activeTab === 'manual' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Kegiatan *</label>
                    <select name="kegiatan" value={formData.kegiatan} onChange={handleInputChange} className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none">
                      <option value="">Pilih Kegiatan</option>
                      {kegiatan.map((k, i) => <option key={i} value={k["Nama Kegiatan"]}>{k["Nama Kegiatan"]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Filter Kelas *</label>
                    <select name="kelas" value={formData.kelas} onChange={(e) => {handleInputChange(e); setCurrentPageManual(1);}} className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none">
                      <option value="">Semua Kelas</option>
                      {kelas.map((k, i) => <option key={i} value={k["Nama Kelas"]}>{k["Nama Kelas"]}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Petugas *</label>
                  <input type="text" name="petugas" value={formData.petugas} onChange={handleInputChange} placeholder="Masukkan nama petugas" className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Cari Siswa</label>
                  <input 
                    type="text" value={cariSiswaManual} onChange={(e) => {setCariSiswaManual(e.target.value); setCurrentPageManual(1);}}
                    placeholder="Cari berdasarkan nama atau NIS..." 
                    className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 outline-none" 
                  />
                </div>

                <div className="flex justify-between items-center text-sm mt-4">
                  <div className="flex items-center gap-2">
                    Tampilkan:
                    <select value={itemsPerPageManual} onChange={(e) => {setItemsPerPageManual(Number(e.target.value)); setCurrentPageManual(1);}} className="border rounded p-1 outline-none focus:ring-2 focus:ring-violet-500">
                      <option value="10">10</option>
                      <option value="20">20</option>
                      <option value="50">50</option>
                    </select>
                    siswa per halaman
                  </div>
                  <div className="text-slate-500">Total: <span className="font-bold text-slate-800">{filteredSiswaManual.length}</span> siswa</div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded mt-2">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100 text-slate-500 text-xs font-semibold uppercase border-b border-slate-200">
                      <tr>
                        <th className="p-3 w-10">NO</th>
                        <th className="p-3 w-20">KELAS</th>
                        <th className="p-3 w-24">NIS</th>
                        <th className="p-3 min-w-[200px]">NAMA SISWA</th>
                        <th className="p-3 w-12">JK</th>
                        <th className="p-3 w-24">AGAMA</th>
                        <th className="p-3 min-w-[320px]">STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSiswaManual.length > 0 ? (
                        paginatedSiswaManual.map((row, idx) => (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-amber-50/80 bg-amber-50/40 transition-colors">
                            <td className="p-3">{(currentPageManual - 1) * itemsPerPageManual + idx + 1}</td>
                            <td className="p-3 font-medium">{row.Kelas}</td>
                            <td className="p-3 text-slate-500">{row.NIS}</td>
                            <td className="p-3 font-bold text-slate-700">{row["Nama Siswa"]}</td>
                            <td className="p-3">{row.JK}</td>
                            <td className="p-3">{row.Agama}</td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-1.5">
                                {renderStatusButtons(row)}
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="p-8 text-center text-slate-400">Tidak ada siswa ditemukan</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                
                {/* Manual Pagination Controls */}
                {totalPagesManual > 1 && (
                  <div className="flex justify-end gap-1 mt-2">
                    <button disabled={currentPageManual === 1} onClick={() => setCurrentPageManual(p => p - 1)} className="px-3 py-1.5 text-sm bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50">Sebelumnya</button>
                    <button disabled={currentPageManual === totalPagesManual} onClick={() => setCurrentPageManual(p => p + 1)} className="px-3 py-1.5 text-sm bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50">Berikutnya</button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'otomatis' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Kegiatan *</label>
                    <select name="kegiatan" value={formData.kegiatan} onChange={handleInputChange} className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none">
                      <option value="">Pilih Kegiatan</option>
                      {kegiatan.map((k, i) => <option key={i} value={k["Nama Kegiatan"]}>{k["Nama Kegiatan"]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Petugas *</label>
                    <input type="text" name="petugas" value={formData.petugas} onChange={handleInputChange} placeholder="Masukkan nama petugas" className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 outline-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Input NIS *</label>
                  <textarea 
                    name="nisOtomatis" value={formData.nisOtomatis} onChange={handleInputChange}
                    placeholder="Masukkan NIS (pisahkan dengan koma atau enter)&#10;Contoh: 250004, 240023, 230001" 
                    rows="4"
                    className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-2 focus:ring-violet-500 outline-none resize-y"
                  ></textarea>
                  <p className="text-xs text-amber-500 mt-1 flex items-center gap-1">
                    <span className="text-sm">💡</span> Tips: Pisahkan NIS dengan koma atau tekan Enter untuk setiap NIS
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <button onClick={() => processPresensi('otomatis')} className="w-full bg-violet-600 hover:bg-violet-700 text-white font-medium py-3 rounded shadow-sm transition flex items-center justify-center gap-2">
                    <Rocket size={18} /> Proses Presensi Otomatis
                  </button>
                  <button onClick={() => setFormData(p => ({...p, nisOtomatis: ''}))} className="w-full bg-slate-500 hover:bg-slate-600 text-white font-medium py-3 rounded shadow-sm transition flex items-center justify-center gap-2">
                    <Trash2 size={18} /> Bersihkan Input NIS
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Riwayat Presensi */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="text-xl">📜</span> Riwayat Presensi
            </h2>
            <div className="flex gap-2">
              <button className="bg-red-400 hover:bg-red-500 text-white px-3 py-1.5 rounded text-sm font-medium flex items-center gap-1"><Trash2 size={14}/> Hapus (0)</button>
              <button className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-sm font-medium flex items-center gap-1"><FileText size={14}/> CSV</button>
              <button className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-sm font-medium flex items-center gap-1"><Download size={14}/> Excel</button>
              <button className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded text-sm font-medium flex items-center gap-1"><FileText size={14}/> PDF</button>
            </div>
          </div>

          {/* Filters */}
          <div className="space-y-4 mb-4">
            <div className="flex justify-between items-center text-sm">
              <div className="flex items-center gap-2">
                Tampilkan:
                <select value={itemsPerPage} onChange={(e) => {setItemsPerPage(Number(e.target.value)); setCurrentPage(1);}} className="border rounded p-1 outline-none">
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
                data per halaman
              </div>
              <div className="text-slate-500">Total: <span className="font-bold text-slate-800">{filteredPresensi.length}</span> data</div>
            </div>

            <div>
              <label className="flex items-center gap-1 text-sm text-slate-600 mb-1"><Search size={14}/> Cari Data Riwayat</label>
              <input type="text" name="search" value={filters.search} onChange={handleFilterChange} placeholder="Cari berdasarkan NIS atau Nama Siswa..." className="w-full border rounded p-2 text-sm outline-none focus:border-violet-500" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Filter Tanggal</label>
                <div className="relative">
                  <input type="date" name="tanggal" value={filters.tanggal} onChange={handleFilterChange} className="w-full border rounded p-2 text-sm outline-none focus:border-violet-500" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Filter Kegiatan</label>
                <select name="kegiatan" value={filters.kegiatan} onChange={handleFilterChange} className="w-full border rounded p-2 text-sm outline-none focus:border-violet-500">
                  <option value="">Semua Kegiatan</option>
                  {kegiatan.map((k, i) => <option key={i} value={k["Nama Kegiatan"]}>{k["Nama Kegiatan"]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Filter Kelas</label>
                <select name="kelas" value={filters.kelas} onChange={handleFilterChange} className="w-full border rounded p-2 text-sm outline-none focus:border-violet-500">
                  <option value="">Semua Kelas</option>
                  {kelas.map((k, i) => <option key={i} value={k["Nama Kelas"]}>{k["Nama Kelas"]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Filter Status</label>
                <select name="status" value={filters.status} onChange={handleFilterChange} className="w-full border rounded p-2 text-sm outline-none focus:border-violet-500">
                  <option value="">Semua Status</option>
                  <option value="Hadir">Hadir</option>
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Alpa">Alpa</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase border-b border-slate-200">
                <tr>
                  <th className="p-3"><input type="checkbox" className="rounded" /></th>
                  <th className="p-3">NO</th>
                  <th className="p-3">TANGGAL</th>
                  <th className="p-3">WAKTU</th>
                  <th className="p-3">KEGIATAN</th>
                  <th className="p-3">KELAS</th>
                  <th className="p-3">NIS</th>
                  <th className="p-3">NAMA SISWA</th>
                  <th className="p-3">JK</th>
                  <th className="p-3">AGAMA</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">KETERANGAN</th>
                  <th className="p-3">PETUGAS</th>
                </tr>
              </thead>
              <tbody>
                {paginatedPresensi.length > 0 ? (
                  paginatedPresensi.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3"><input type="checkbox" className="rounded" /></td>
                      <td className="p-3">{(currentPage - 1) * itemsPerPage + idx + 1}</td>
                      <td className="p-3">{row.Tanggal || row.tanggal}</td>
                      <td className="p-3">{row.Waktu || row.waktu}</td>
                      <td className="p-3">{row.Kegiatan || row.kegiatan}</td>
                      <td className="p-3">{row.Kelas || row.kelas}</td>
                      <td className="p-3">{row.NIS || row.nis}</td>
                      <td className="p-3">{row["Nama Siswa"] || row.nama}</td>
                      <td className="p-3">{row.JK || row.jk}</td>
                      <td className="p-3">{row.Agama || row.agama}</td>
                      <td className="p-3"><span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs">{row.Status || row.status}</span></td>
                      <td className="p-3">{row.Keterangan || row.keterangan}</td>
                      <td className="p-3">{row.Petugas || row.petugas}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="13" className="p-8 text-center text-slate-400">Belum ada data presensi</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col md:flex-row justify-between items-center mt-4 text-sm text-slate-500 gap-4">
            <div>
              Menampilkan {filteredPresensi.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, filteredPresensi.length)} dari {filteredPresensi.length} data
            </div>
            <div className="flex gap-1">
              <button disabled={currentPage === 1} onClick={() => setCurrentPage(1)} className="px-3 py-1.5 bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50"><ChevronsLeft size={16}/></button>
              <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-1.5 bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50 flex items-center gap-1">Sebelumnya</button>
              <span className="px-3 py-1.5">Halaman {currentPage} dari {totalPages}</span>
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-1.5 bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50 flex items-center gap-1">Berikutnya</button>
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(totalPages)} className="px-3 py-1.5 bg-slate-100 border rounded hover:bg-slate-200 disabled:opacity-50"><ChevronsRight size={16}/></button>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}

// Komponen Card Statistik
function StatCard({ icon, title, value, color }) {
  return (
    <div className={`bg-white rounded-lg shadow-sm border border-slate-200 border-t-4 ${color} p-5 flex flex-col items-center justify-center gap-2`}>
      <div className="bg-slate-50 p-3 rounded-full mb-1">
        {icon}
      </div>
      <div className="text-xs text-slate-500 font-medium">{title}</div>
      <div className="text-2xl font-bold text-slate-800">{value}</div>
    </div>
  );
}