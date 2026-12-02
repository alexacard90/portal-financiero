import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ShieldCheck,
  FileText,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageCircle,
  LogOut,
  Users,
  Building2,
  Send,
  UserPlus,
  LogIn,
  RefreshCw
} from "lucide-react";

// CONFIGURACIÓN REAL DE TU AMIGA (Modifica lo que está entre comillas)
const BROKER_EMAIL = "solicitudes.credito.serfinanza@gmail.com"; 
const BROKER_PHONE = "573138231893"; // Con código de país sin el +, ej: 57321...

// CONFIGURACIÓN DE SUPABASE
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// CÓDIGO ESPÍA PARA DIAGNÓSTICO
console.log("REPORTE DE SEGURIDAD:");
console.log("1. URL recibida de Vercel:", supabaseUrl);
console.log("2. KEY recibida de Vercel:", supabaseKey ? "Sí hay una llave oculta" : "Vacío/Undefined");

const supabase = createClient(supabaseUrl, supabaseKey);

const STAGES = [
  "Perfil en Evaluación",
  "Recepción de Documentos",
  "Radicado en Banco",
  "Crédito Aprobado",
  "Archivado (Sin éxito)",
  "Desembolsado (Exitoso)"
];

export default function App() {
  const [clients, setClients] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [regForm, setRegForm] = useState({
    name: "", email: "", password: "", cedula: "", phone: "", countryCode: "+57", creditType: "Libre Inversión", amount: ""
  });

  const [selectedClientId, setSelectedClientId] = useState(null);
  const [filterStage, setFilterStage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileForm, setProfileForm] = useState({
    activity: "Empleado", income: "", expenses: "", city: "", address: "", 
    refPersonalName: "", refPersonalPhone: "", refFamilyName: "", refFamilyPhone: "",
    contractType: "Término fijo", timeInCompany: "", businessType: "", pensionFund: ""
  });
  const [newNotice, setNewNotice] = useState("");
  const [adminEditMode, setAdminEditMode] = useState(false);
const [adminEditForm, setAdminEditForm] = useState({});
const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState("");

  // ==========================================
  // MOTOR DE SINCRONIZACIÓN EN LA NUBE (SUPABASE)
  // ==========================================
  const fetchClients = async () => {
    setIsSyncing(true);
    try {
      const { data, error } = await supabase.from("clientes_broker").select("*").order("stage", { ascending: true });
      if (error) throw error;
      
      if (data) {
        const cleanData = data.map(c => ({
          ...c,
          documents: c.documents || [],
          notifications: c.notifications || []
        }));
        setClients(cleanData);
      }
    } catch (error) {
      console.error("Error al descargar datos de Supabase:", error.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Descargar datos y detectar ingresos por Enlace Mágico o Cambio de Contraseña
  useEffect(() => {
    fetchClients();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "PASSWORD_RECOVERY" || window.location.hash.includes("type=recovery")) {
        setIsResettingPassword(true);
        return;
      }

      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
        const userEmail = session.user.email?.toLowerCase();

        if (userEmail === BROKER_EMAIL.toLowerCase()) {
          setCurrentUser({ role: "broker", email: BROKER_EMAIL, name: "Panel Broker" });
          fetchClients();
          return;
        }

        const { data: clientData } = await supabase
          .from("clientes_broker")
          .select("*")
          .eq("auth_id", session.user.id)
          .single();

        if (clientData) {
          if (clientData.stage >= 5) {
            setErrorMsg("Tu trámite ha finalizado. Ya no tienes acceso activo al portal.");
            await supabase.auth.signOut();
          } else {
            const cleanClient = {
              ...clientData,
              documents: clientData.documents || [],
              notifications: clientData.notifications || []
            };
            setClients((prev) => {
              const exists = prev.some((c) => c.id === cleanClient.id);
              return exists
                ? prev.map((c) => (c.id === cleanClient.id ? cleanClient : c))
                : [...prev, cleanClient];
            });
            setErrorMsg("");
            setCurrentUser({ role: "client", id: cleanClient.id });
          }
        }
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const getRequiredDocs = (activity) => {
    const docs = [{ id: "cedula", title: "Cédula de ciudadanía (legible por ambas caras)" }];
    if (activity === "Empleado") {
      docs.push({ id: "ingresos", title: "Certificación laboral o 3 últimos desprendibles de nómina o extractos bancarios de los últimos tres meses" });
    } else if (activity === "Independiente") {
      docs.push({ id: "ingresos", title: "Extractos bancarios de los últimos 3 meses" });
    } else if (activity === "Pensionado") {
      docs.push({ id: "ingresos", title: "Extractos bancarios de los últimos 3 meses o tres últimos desprendibles de pago de la pensión" });
    }
    return docs;
  };

  const formatMoney = (val) => {
    const num = val.replace(/\D/g, "");
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

 const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("⏳ Verificando credenciales...");
    const cleanEmail = loginEmail.trim().toLowerCase();

    // 1. Iniciar sesión oficialmente en Supabase
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: loginPassword,
    });

    if (authError) {
      setErrorMsg("Correo o contraseña incorrectos.");
      return;
    }

    // 2. Si es la administradora
    if (cleanEmail === BROKER_EMAIL.toLowerCase()) {
      setCurrentUser({ role: "broker", email: BROKER_EMAIL, name: "Panel Broker" });
      fetchClients();
      setErrorMsg("");
      return;
    }

    // 3. Si es un cliente, buscar su expediente
    const { data: clientData, error: dbError } = await supabase
      .from("clientes_broker")
      .select("*")
      .eq("auth_id", authData.user.id)
      .single();

    if (dbError || !clientData) {
      setErrorMsg("No se encontró el expediente asociado a esta cuenta.");
      return;
    }

    if (clientData.stage >= 5) {
      setErrorMsg("Tu trámite ha finalizado. Ya no tienes acceso activo al portal.");
      supabase.auth.signOut();
    } else {
      setErrorMsg("");
      setCurrentUser({ role: "client", id: clientData.id });
    }
  };
const handleRegister = async (e) => {
    e.preventDefault();
    if (!regForm.name || !regForm.email || !regForm.password) return;
    setErrorMsg("⏳ Creando cuenta segura en la nube...");

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: regForm.email.trim().toLowerCase(),
      password: regForm.password,
    });

    if (authError) {
      setErrorMsg("Este correo ya está registrado o la clave es muy débil (Mínimo 6 caracteres).");
      return;
    }
    // 2. Crear el expediente en la bóveda
    const newClient = {
      id: "C-" + Math.floor(1000 + Math.random() * 9000),
      auth_id: authData.user.id, // Vincula la fila con la identidad encriptada
      name: regForm.name,
      cedula: regForm.cedula,
      email: regForm.email.trim().toLowerCase(),
      password: "Encriptada por seguridad", 
      phone: regForm.countryCode + " " + regForm.phone,
      creditType: regForm.creditType,
      amount: regForm.amount,
      stage: 1,
      profileData: null,
      documents: [],
      notifications: [{ id: Date.now().toString(), date: "Hoy", text: "Bienvenido. Por favor completa tu perfil financiero." }]
    };

    const { error: dbError } = await supabase.from("clientes_broker").insert([newClient]);
    if (dbError) {
      setErrorMsg("❌ Error de red al crear expediente. " + dbError.message);
      return;
    }

    setClients([...clients, newClient]);
    setErrorMsg("");
    setCurrentUser({ role: "client", id: newClient.id });
  };

  const handleSaveProfile = async (clientId, e) => {
    e.preventDefault();
    
    // Guardar perfil en la nube
    const { error } = await supabase.from("clientes_broker").update({ profileData: profileForm }).eq("id", clientId);
    if (error) {
      alert("Error al guardar en la nube: " + error.message);
      return;
    }

    setClients(prev => prev.map(c => c.id === clientId ? { ...c, profileData: profileForm } : c));
    alert("¡Datos financieros guardados con éxito!");
  };

  const handleFileUpload = async (clientId, docId, file) => {
    if (!file) return;
    alert("⏳ Subiendo archivo a la bóveda segura, espera un momento...");

    try {
      const fileExt = file.name.split('.').pop().toLowerCase();
      const allowedExts = ["pdf", "jpg", "jpeg", "png", "heic", "doc", "docx"];
      if (!allowedExts.includes(fileExt)) {
        alert("❌ Formato no permitido. Por seguridad, solo aceptamos PDF, Imágenes o documentos de Word.");
        return;
      }
      
      const safeName = file.name.replace(/[^a-zA-Z0-9]/g, '');
      const uniqueName = `${clientId}_${docId}_${Date.now()}_${safeName}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from('documentos')
        .upload(uniqueName, file, { cacheControl: '3600', upsert: false });

      if (error) {
        alert("❌ Error técnico exacto: " + error.message);
        return;
      }

      const { data: urlData } = supabase.storage.from('documentos').getPublicUrl(uniqueName);

      const client = clients.find(c => c.id === clientId);
      let updatedDocs = [...(client.documents || [])];
      const docIndex = updatedDocs.findIndex(d => d.id === docId);

      if (docIndex >= 0) {
        const currentFiles = updatedDocs[docIndex].uploadedFiles || [];
        if (currentFiles.length < 10) {
          updatedDocs[docIndex] = { ...updatedDocs[docIndex], status: "cargado", uploadedFiles: [...currentFiles, { name: file.name, url: urlData.publicUrl }] };
        }
      } else {
        updatedDocs.push({ id: docId, status: "cargado", uploadedFiles: [{ name: file.name, url: urlData.publicUrl }] });
      }

      // Guardar enlace del archivo en la base de datos de la nube
      const { error: dbError } = await supabase.from("clientes_broker").update({ documents: updatedDocs }).eq("id", clientId);
      if (dbError) {
        alert("❌ Archivo subido pero hubo error al enlazarlo en la base de datos.");
        return;
      }

      setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, documents: updatedDocs } : c)));
      alert("✅ ¡Archivo cargado con éxito!");
    } catch (err) {
      alert("❌ Error grave en la aplicación: " + err.message);
    }
  };

  const toggleClientVerified = async (clientId, currentStatus) => {
    const newStatus = !currentStatus;
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, admin_verified: newStatus } : c))
    );
    const { error } = await supabase
      .from("clientes_broker")
      .update({ admin_verified: newStatus })
      .eq("id", clientId);
    if (error) {
      alert("❌ Error al guardar el chulito en la nube: " + error.message);
      setClients((prev) =>
        prev.map((c) => (c.id === clientId ? { ...c, admin_verified: currentStatus } : c))
      );
    }
  };
  const updateClientStage = async (clientId, newStage) => {
    const { error } = await supabase.from("clientes_broker").update({ stage: Number(newStage) }).eq("id", clientId);
    if (!error) {
      setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, stage: Number(newStage) } : c)));
    }
  };

  const updateClientCampaign = async (clientId, newCampaign) => {
    const { error } = await supabase
      .from("clientes_broker")
      .update({ campaign_origin: newCampaign })
      .eq("id", clientId);
    if (error) {
      alert("Error al guardar la campaña: " + error.message);
      return;
    }
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, campaign_origin: newCampaign } : c))
    );
  };
  const updateDocStatus = async (clientId, docId, status) => {
    const feedback = status === "rechazado" || status === "correccion" ? prompt("Indica al cliente el motivo para corregir el documento:") || "Por favor vuelve a subir un archivo legible." : "";
    const client = clients.find(c => c.id === clientId);
    const updatedDocs = (client.documents || []).map((d) => (d.id === docId ? { ...d, status, feedback } : d));
    
    await supabase.from("clientes_broker").update({ documents: updatedDocs }).eq("id", clientId);
    setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, documents: updatedDocs } : c)));
  };

  const sendNotification = async (clientId) => {
    if (!newNotice.trim()) return;
    const client = clients.find(c => c.id === clientId);
    const newNotifList = [{ id: Date.now().toString(), date: "Hoy", text: newNotice }, ...(client.notifications || [])];
    
    await supabase.from("clientes_broker").update({ notifications: newNotifList }).eq("id", clientId);
    setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, notifications: newNotifList } : c)));
    setNewNotice("");
  };

  const handleAdminSave = async (clientId, e) => {
e.preventDefault();
// 1. Empaquetar los datos básicos
const rootData = {
name: adminEditForm.name,
cedula: adminEditForm.cedula,
phone: adminEditForm.phone,
email: adminEditForm.email,
creditType: adminEditForm.creditType,
amount: adminEditForm.amount
};
// 2. Empaquetar los datos del perfil financiero
const profileData = {
activity: adminEditForm.activity,
city: adminEditForm.city,
income: adminEditForm.income,
expenses: adminEditForm.expenses,
address: adminEditForm.address,
contractType: adminEditForm.contractType,
timeInCompany: adminEditForm.timeInCompany,
businessType: adminEditForm.businessType,
pensionFund: adminEditForm.pensionFund,
refPersonalName: adminEditForm.refPersonalName,
refPersonalPhone: adminEditForm.refPersonalPhone,
refFamilyName: adminEditForm.refFamilyName,
refFamilyPhone: adminEditForm.refFamilyPhone
};
// 3. Enviar todo a la bóveda de Supabase
const { error } = await supabase.from("clientes_broker").update({ ...rootData, profileData }).eq("id", clientId);
if (error) { alert("❌ Error al guardar: " + error.message); return; }

// 4. Actualizar la pantalla de inmediato sin recargar
setClients(prev => prev.map(c => c.id === clientId ? { ...c, ...rootData, profileData } : c));
setAdminEditMode(false);
};
  const downloadExcel = () => {
    if (clients.length === 0) {
      alert("No hay clientes para descargar.");
      return;
    }
    let csv = "ID,Fecha Registro,Nombre,Cedula,Origen Campaña,Celular,Correo,Tipo Credito,Monto Solicitado,Etapa,Actividad,Detalle Actividad,Ingresos,Gastos,Ciudad,Direccion,Ref Personal,Ref Familiar\n";
    
    clients.forEach(c => {
      const p = c.profileData || {};
      let extra = "";
      if (p.activity === "Empleado") extra = `Contrato: ${p.contractType} | Tiempo: ${p.timeInCompany} años`;
      else if (p.activity === "Independiente") extra = `Negocio: ${p.businessType}`;
      else if (p.activity === "Pensionado") extra = `Fondo: ${p.pensionFund}`;

const fechaRegistro = c.created_at ? new Date(c.created_at).toLocaleString("es-CO", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true }).replace(",", "") : "Sin fecha";
      csv += `${c.id},"${fechaRegistro}","${c.name}",${c.cedula},"${c.campaign_origin || 'Sin asignar'}","${c.phone}","${c.email}","${c.creditType}","${c.amount}",${STAGES[c.stage - 1]},"${p.activity || ''}","${extra}","${p.income || ''}","${p.expenses || ''}","${p.city || ''}","${p.address || ''}","${p.refPersonalName || ''} - Tel: ${p.refPersonalPhone || ''}","${p.refFamilyName || ''} - Tel: ${p.refFamilyPhone || ''}"\n`;
    });
    
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "Base_Clientes_Broker.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (newPasswordInput.length < 6) {
      setErrorMsg("La nueva contraseña debe tener mínimo 6 caracteres.");
      return;
    }
    setErrorMsg("⏳ Guardando tu nueva contraseña...");
    const { error } = await supabase.auth.updateUser({ password: newPasswordInput });
    if (error) {
      setErrorMsg("❌ Error al cambiar la contraseña: " + error.message);
      return;
    }
    alert("✅ ¡Contraseña actualizada con éxito! Ya puedes ingresar con tu nueva clave.");
    setNewPasswordInput("");
    setErrorMsg("");
    setIsResettingPassword(false);
    await supabase.auth.signOut();
    setCurrentUser(null);
  };

  if (isResettingPassword) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 space-y-4">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-lg">
            <ShieldCheck className="w-7 h-7" />
            <span>Crear Nueva Contraseña</span>
          </div>
          <p className="text-xs text-slate-600">
            Escribe tu nueva contraseña para volver a ingresar al portal financiero (mínimo 6 caracteres).
          </p>
          {errorMsg && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg">{errorMsg}</div>}
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <input
              type="password"
              required
              minLength={6}
              placeholder="Nueva contraseña (mínimo 6 caracteres)"
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-lg text-sm">
              Guardar Nueva Contraseña
            </button>
          </form>
        </div>
      </div>
    );
  }
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#C8102E] relative overflow-x-hidden flex flex-col">
        {/* Detalle decorativo azul en la esquina inferior derecha */}
        <div className="hidden md:block fixed -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#1B1464] pointer-events-none z-0" />

        {/* BARRA SUPERIOR BLANCA */}
        <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
          <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo-serfinanza.png"
                alt="Banco Serfinanza"
                className="h-9 md:h-10 w-auto object-contain"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs md:text-sm text-slate-600">
              <span className="text-slate-400">Solicitando</span>
              <span className="font-bold text-slate-800">Estudio de Crédito Digital</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1B1464]" /> Conexión Segura
              </span>
              <a
                href={`https://wa.me/${BROKER_PHONE}?text=${encodeURIComponent("Hola, necesito ayuda con mi solicitud de crédito.")}`}
                target="_blank"
                rel="noreferrer"
                className="bg-[#C8102E] hover:bg-[#a50d25] text-white text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">Asesoría</span>
              </a>
            </div>
          </div>
        </header>

        {/* CONTENEDOR CENTRAL BLANCO SOBRE FONDO ROJO */}
        <div className="flex-1 flex items-stretch justify-center px-3 sm:px-6 md:px-10 z-10">
          <div className="bg-white w-full max-w-5xl shadow-2xl grid md:grid-cols-12 overflow-hidden">

            {/* COLUMNA IZQUIERDA: IMAGEN DE PERSONAS + INFORMACIÓN DE CONFIANZA */}
            <div className="md:col-span-7 p-6 md:p-10 flex flex-col justify-between bg-white">
              <div>
          
                {/* FOTO DE LAS PERSONAS CON MARCO ROJO */}
                <div className="relative mb-6 flex justify-center">
                  <div className="relative w-full max-w-md rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 shadow-md">
                    <div className="absolute top-0 left-0 w-24 h-24 bg-[#C8102E] rounded-br-[60px] opacity-90 pointer-events-none" />
                    <img
                      src="/personas.png"
                      alt="Clientes satisfechos con su crédito"
                      className="relative z-10 w-full h-60 md:h-72 object-cover object-top"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  </div>
                </div>

                <h1 className="text-xl md:text-2xl font-bold text-[#1B1464] mb-2">
                  ¡Inicia tu solicitud de crédito en minutos!
                </h1>
                <p className="text-xs md:text-sm text-slate-600 mb-5 leading-relaxed">
                  Este es un canal <strong>100% seguro y confidencial</strong>. Toda tu información está encriptada y se utiliza exclusivamente para el análisis y estudio de tu crédito.
                </p>

                {/* PASOS SIMPLIFICADOS Y DOCUMENTOS */}
                <div className="grid sm:grid-cols-2 gap-3 mb-5 text-xs">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                    <p className="font-bold text-[#1B1464] mb-1.5">Cómo iniciar tu estudio:</p>
                    <ul className="space-y-1.5 text-slate-600">
                      <li><strong className="text-[#C8102E]">1.</strong> Elige <strong>"Nuevo Cliente"</strong> y completa tus datos.</li>
                      <li><strong className="text-[#C8102E]">2.</strong> Crea tu clave (<strong>mínimo 6 caracteres</strong>: letras, números o símbolos).</li>
                      <li><strong className="text-[#C8102E]">3.</strong> Ingresa, carga tus documentos y chatea por WhatsApp con tu asesora.</li>
                    </ul>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                    <p className="font-bold text-[#1B1464] mb-1.5">Ten a la mano (PDF o Foto):</p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 mb-2">
                      <li>Cédula de ciudadanía original (legible).</li>
                      <li>Extractos bancarios (últimos 3 meses).</li>
                      <li>Certificación laboral o RUT.</li>
                    </ul>
                    <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-1.5">
                      <strong>Aplica para personas reportadas</strong> si demuestras capacidad de pago.
                    </p>
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900 text-xs">
                  <p className="font-bold">⚠️ Guarda este enlace</p>
                  <p className="mt-0.5 text-amber-800">
                    Copia esta dirección web en tus notas para volver a ingresar en <strong>"Iniciar Sesión"</strong> y revisar el avance de tu trámite.
                  </p>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 mt-5 leading-tight">
                *Al registrarte, autorizas el tratamiento de tus datos personales exclusivamente para el análisis crediticio. Política de protección de datos: www.bancoserfinanza.com
              </p>
            </div>

            {/* COLUMNA DERECHA: FORMULARIO MINIMALISTA */}
            <div className="md:col-span-5 bg-[#F8F9FB] border-t md:border-t-0 md:border-l border-slate-200 p-6 md:p-8 flex flex-col justify-center">
              <div className="text-center mb-6">
                <h2 className="text-xl md:text-2xl font-medium text-slate-800 leading-snug">
                  Ingresa los siguientes datos para iniciar o retomar.
                </h2>
              </div>

              {/* PESTAÑAS INICIAR SESIÓN / NUEVO CLIENTE */}
              <div className="flex gap-1.5 mb-5 bg-slate-200/70 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setIsRegistering(false)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    !isRegistering
                      ? "bg-white shadow-sm text-[#1B1464]"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" /> Iniciar Sesión
                </button>
                <button
                  type="button"
                  onClick={() => setIsRegistering(true)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    isRegistering
                      ? "bg-white shadow-sm text-[#C8102E]"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Nuevo Cliente
                </button>
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
                  {errorMsg}
                </div>
              )}

              {!isRegistering ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-sm focus-within:border-[#1B1464] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Correo electrónico*
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="ejemplo@correo.com"
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-sm focus-within:border-[#1B1464] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Contraseña*
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#3E434B] hover:bg-[#1B1464] text-white font-semibold py-3 rounded-xl text-sm shadow-sm transition-colors mt-2"
                  >
                    Ingresar al Portal
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Nombre completo*
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Tu nombre y apellidos"
                      value={regForm.name}
                      onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Cédula de Ciudadanía*
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Número de documento"
                      value={regForm.cedula}
                      onChange={(e) => setRegForm({ ...regForm, cedula: e.target.value.replace(/\D/g, "") })}
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Número Móvil*
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={regForm.countryCode}
                        onChange={(e) => setRegForm({ ...regForm, countryCode: e.target.value })}
                        className="text-sm font-semibold text-slate-700 bg-transparent outline-none cursor-pointer border-r border-slate-200 pr-2"
                      >
                        <option value="+57">🇨🇴 +57</option>
                        <option value="+1">🇺🇸 +1</option>
                      </select>
                      <input
                        type="tel"
                        required
                        placeholder="300 000 0000"
                        value={regForm.phone}
                        onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                        className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Correo electrónico*
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="ejemplo@correo.com"
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                      Crear contraseña*
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Crear contraseña (mínimo 6 caracteres)"
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      className="w-full text-sm text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                        Tipo de Crédito*
                      </label>
                      <select
                        value={regForm.creditType}
                        onChange={(e) => setRegForm({ ...regForm, creditType: e.target.value })}
                        className="w-full text-xs font-medium text-slate-800 bg-transparent outline-none cursor-pointer"
                      >
                        <option>Libre Inversión</option>
                        <option>Crédito Hipotecario</option>
                        <option>Compra de Cartera</option>
                        <option>Crédito Vehículo</option>
                      </select>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm focus-within:border-[#C8102E] transition-colors">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                        Monto Solicitado*
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ej. 40.000.000"
                        value={regForm.amount}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "");
                          const formatted = raw.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
                          setRegForm({ ...regForm, amount: formatted });
                        }}
                        className="w-full text-xs text-slate-800 placeholder-slate-300 outline-none bg-transparent"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#3E434B] hover:bg-[#C8102E] text-white font-semibold py-3 rounded-xl text-sm shadow-sm transition-colors mt-1"
                  >
                    Crear Expediente
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (currentUser.role === "client") {
    const client = clients.find((c) => c.id === currentUser.id);
    if (!client) return null;
    const whatsappUrl = `https://wa.me/${BROKER_PHONE}?text=${encodeURIComponent(
      `Hola, soy ${client.name} (Expediente ${client.id}). Tengo una consulta sobre mi solicitud.`
    )}`;

    return (
      <div className="min-h-screen bg-[#C8102E] relative overflow-x-hidden flex flex-col">
        <div className="hidden md:block fixed -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#1B1464] pointer-events-none z-0" />

        {/* BARRA SUPERIOR BLANCA */}
        <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
          <div className="max-w-5xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo-serfinanza.png"
                alt="Logo"
                className="h-9 md:h-10 w-auto object-contain"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <span className="hidden sm:inline-block border-l border-slate-200 pl-3 text-sm font-bold text-[#1B1464]">
                Mi Solicitud de Crédito
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs font-semibold text-slate-600">{client.name}</span>
              <button
                onClick={async () => { await supabase.auth.signOut(); setCurrentUser(null); }}
                className="flex items-center gap-1.5 text-xs font-bold bg-[#3E434B] hover:bg-[#C8102E] text-white px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" /> Salir
              </button>
            </div>
          </div>
        </header>

        {/* CONTENEDOR CENTRAL */}
        <div className="flex-1 flex items-stretch justify-center px-3 sm:px-6 md:px-10 z-10">
          <main className="bg-[#F8F9FB] w-full max-w-5xl shadow-2xl p-5 md:p-8 space-y-6">
            {/* TARJETA DE ESTADO DEL EXPEDIENTE */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                  <span className="inline-block text-[11px] font-bold text-[#C8102E] bg-red-50 border border-red-100 px-2.5 py-0.5 rounded-full uppercase mb-1">
                    Expediente {client.id}
                  </span>
                  <h2 className="text-xl font-bold text-[#1B1464]">
                    {client.creditType} — ${client.amount}
                  </h2>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs md:text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Soporte por WhatsApp
                </a>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {STAGES.map((label, idx) => {
                  const stepNum = idx + 1;
                  const active = client.stage >= stepNum;
                  const isCurrent = client.stage === stepNum;
                  return (
                    <div
                      key={label}
                      className={`p-3 rounded-xl border transition-all ${
                        isCurrent
                          ? "bg-[#1B1464] border-[#1B1464] text-white shadow-sm"
                          : active
                          ? "bg-red-50/70 border-[#C8102E]/40 text-[#1B1464]"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      <div className={`text-[11px] font-bold mb-1 ${isCurrent ? "text-red-200" : active ? "text-[#C8102E]" : "text-slate-400"}`}>
                        Paso {stepNum}
                      </div>
                      <div className="text-xs font-semibold leading-tight">{label}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PERFIL FINANCIERO */}
            {!client.profileData ? (
              <form onSubmit={(e) => handleSaveProfile(client.id, e)} className="bg-white p-6 rounded-2xl shadow-sm border-t-4 border-t-[#C8102E] border-x border-b border-slate-200 space-y-4">
                <h3 className="font-bold text-[#1B1464] text-lg border-b border-slate-100 pb-2">
                  Paso 1: Completa tu perfil financiero
                </h3>

                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Actividad Económica</label>
                    <select required value={profileForm.activity} onChange={(e) => setProfileForm({ ...profileForm, activity: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464] cursor-pointer bg-white">
                      <option value="Empleado">Empleado</option>
                      <option value="Independiente">Independiente</option>
                      <option value="Pensionado">Pensionado</option>
                    </select>
                  </div>

                  {profileForm.activity === "Empleado" && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tipo de contrato</label>
                        <select required value={profileForm.contractType} onChange={(e) => setProfileForm({ ...profileForm, contractType: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464] cursor-pointer bg-white">
                          <option value="Término fijo">Término fijo</option>
                          <option value="Indefinido">Indefinido</option>
                          <option value="Obra labor">Obra labor</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tiempo en la empresa</label>
                        <div className="flex items-center gap-2">
                          <input type="text" required value={profileForm.timeInCompany} onChange={(e) => setProfileForm({ ...profileForm, timeInCompany: e.target.value.replace(/\D/g, "") })} placeholder="Ej. 2" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                          <span className="text-sm font-bold text-slate-600">años</span>
                        </div>
                      </div>
                    </>
                  )}

                  {profileForm.activity === "Independiente" && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 mb-1">¿De qué trata tu negocio?</label>
                      <input type="text" required value={profileForm.businessType} onChange={(e) => setProfileForm({ ...profileForm, businessType: e.target.value })} placeholder="Ej. Venta de ropa..." className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                    </div>
                  )}

                  {profileForm.activity === "Pensionado" && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 mb-1">Fondo de pensiones al que pertenece</label>
                      <input type="text" required value={profileForm.pensionFund} onChange={(e) => setProfileForm({ ...profileForm, pensionFund: e.target.value })} placeholder="Ej. Colpensiones" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Ingresos Mensuales</label>
                    <input type="text" required value={profileForm.income} onChange={(e) => setProfileForm({ ...profileForm, income: formatMoney(e.target.value) })} placeholder="Ej. 2.500.000" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Gastos Mensuales</label>
                    <input type="text" required value={profileForm.expenses} onChange={(e) => setProfileForm({ ...profileForm, expenses: formatMoney(e.target.value) })} placeholder="Ej. 1.200.000" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Ciudad de Residencia</label>
                    <input type="text" required value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Dirección Exacta</label>
                    <input type="text" required value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]" />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div className="space-y-3 bg-[#F8F9FB] p-4 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-[#1B1464] text-sm">Referencia Personal</h4>
                    <input type="text" required value={profileForm.refPersonalName} onChange={(e) => setProfileForm({ ...profileForm, refPersonalName: e.target.value })} placeholder="Nombre completo" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none bg-white focus:border-[#1B1464]" />
                    <input type="tel" required value={profileForm.refPersonalPhone} onChange={(e) => setProfileForm({ ...profileForm, refPersonalPhone: e.target.value })} placeholder="Teléfono celular" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none bg-white focus:border-[#1B1464]" />
                  </div>
                  <div className="space-y-3 bg-[#F8F9FB] p-4 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-[#1B1464] text-sm">Referencia Familiar</h4>
                    <input type="text" required value={profileForm.refFamilyName} onChange={(e) => setProfileForm({ ...profileForm, refFamilyName: e.target.value })} placeholder="Nombre completo" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none bg-white focus:border-[#1B1464]" />
                    <input type="tel" required value={profileForm.refFamilyPhone} onChange={(e) => setProfileForm({ ...profileForm, refFamilyPhone: e.target.value })} placeholder="Teléfono celular" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none bg-white focus:border-[#1B1464]" />
                  </div>
                </div>
                <button type="submit" className="w-full bg-[#3E434B] hover:bg-[#C8102E] text-white font-bold py-3 rounded-xl mt-4 shadow-sm transition-colors">
                  Guardar Perfil Financiero
                </button>
              </form>
            ) : (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex flex-wrap justify-between items-center gap-4 shadow-sm">
                <p className="text-sm text-emerald-800 font-bold flex items-center gap-2">
                  ✅ Perfil financiero guardado. Ya puedes cargar tus documentos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setProfileForm((prev) => ({ ...prev, ...client.profileData }));
                    setClients((prev) => prev.map((c) => (c.id === client.id ? { ...c, profileData: null } : c)));
                  }}
                  className="text-xs text-emerald-800 font-bold bg-emerald-100 hover:bg-emerald-200 px-4 py-2 rounded-lg transition-colors"
                >
                  Editar mis datos
                </button>
              </div>
            )}

            {/* DOCUMENTOS Y NOTIFICACIONES */}
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:col-span-2">
                <h3 className="font-bold text-[#1B1464] mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#C8102E]" /> Documentos Requeridos
                </h3>

                {!client.profileData ? (
                  <div className="p-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-sm font-semibold text-center">
                    ⚠️ Por favor, llena y guarda tu perfil financiero (Paso 1) en la parte de arriba. Una vez lo guardes, el sistema te mostrará los documentos exactos que debes cargar según tu actividad económica.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {getRequiredDocs(client.profileData.activity).map((reqDoc) => {
                      const docData = (client.documents || []).find((d) => d.id === reqDoc.id) || { id: reqDoc.id, uploadedFiles: [] };
                      const files = docData.uploadedFiles || [];
                      const isFull = files.length >= 10;
                      return (
                        <div key={reqDoc.id} className="border border-slate-200 bg-[#F8F9FB] p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
                          <p className="text-sm font-semibold text-slate-700">{reqDoc.title}</p>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <div className="flex flex-wrap gap-2 justify-end">
                              {files.map((f, i) => (
                                <span key={i} className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1 rounded">
                                  ✅ Archivo {i + 1}
                                </span>
                              ))}
                            </div>
                            {!isFull && (
                              <label className="cursor-pointer bg-[#1B1464] hover:bg-[#C8102E] text-white text-xs font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5 shadow-sm transition-colors">
                                <Upload className="w-3.5 h-3.5" /> {files.length > 0 ? "Cargar otro" : "Cargar PDF / Imagen"}
                                <input type="file" accept=".pdf, .jpg, .jpeg, .png, .heic, .doc, .docx" className="hidden" onChange={(e) => handleFileUpload(client.id, reqDoc.id, e.target.files[0])} />
                              </label>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                <h3 className="font-bold text-[#1B1464]">Actualizaciones de tu Trámite</h3>
                {(client.notifications || []).map((n) => (
                  <div key={n.id} className="p-3 bg-[#F8F9FB] rounded-xl border border-slate-200 text-xs space-y-1">
                    <span className="font-bold text-[#C8102E]">{n.date}</span>
                    <p className="text-slate-700">{n.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const activeClient = clients.find((c) => c.id === selectedClientId) || clients[0];
  const normalizeText = (str) =>
    String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const trimmedSearch = searchQuery.trim();
  const normalizedSearch = normalizeText(trimmedSearch);
  const digitsSearch = trimmedSearch.replace(/\D/g, "");
  const isNumericQuery = digitsSearch.length > 0 && !/[a-zA-Z@]/.test(trimmedSearch);
  const cleanDigitsSearch =
    digitsSearch.length > 10 && digitsSearch.startsWith("57")
      ? digitsSearch.slice(2)
      : digitsSearch;

  const filteredClients = trimmedSearch
    ? clients.filter((c) => {
        const nameMatch = normalizeText(c.name).includes(normalizedSearch);
        const emailMatch = normalizeText(c.email).includes(normalizedSearch);
        const cedulaMatch =
          normalizeText(c.cedula).includes(normalizedSearch) ||
          (isNumericQuery && String(c.cedula || "").replace(/\D/g, "").includes(cleanDigitsSearch));
        const phoneMatch =
          normalizeText(c.phone).includes(normalizedSearch) ||
          (isNumericQuery && String(c.phone || "").replace(/\D/g, "").includes(cleanDigitsSearch));
        return nameMatch || emailMatch || cedulaMatch || phoneMatch;
      })
    : clients.filter((c) => c.stage === filterStage);

  return (
    <div className="min-h-screen bg-[#C8102E] relative overflow-x-hidden flex flex-col">
      <div className="hidden md:block fixed -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#1B1464] pointer-events-none z-0" />

      {/* BARRA SUPERIOR BLANCA ADMINISTRADOR */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-serfinanza.png"
              alt="Logo"
              className="h-9 md:h-10 w-auto object-contain"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            <span className="border-l border-slate-200 pl-3 text-xs md:text-sm font-bold text-[#1B1464]">
              Panel Administrador
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={fetchClients}
              disabled={isSyncing}
              className="text-xs bg-[#1B1464] hover:bg-[#140e4d] disabled:bg-slate-400 text-white px-3 py-2 rounded-lg flex items-center gap-1.5 font-bold shadow-sm transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              {isSyncing ? "Sincronizando..." : "Refrescar Datos"}
            </button>
            <button
              onClick={downloadExcel}
              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg flex items-center gap-1.5 font-bold shadow-sm transition-colors"
            >
              📥 Descargar Base de Datos
            </button>
            <button
              onClick={async () => { await supabase.auth.signOut(); setCurrentUser(null); }}
              className="text-xs bg-[#3E434B] hover:bg-[#C8102E] text-white px-3 py-2 rounded-lg flex items-center gap-1.5 font-bold shadow-sm transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      {/* CONTENEDOR CENTRAL ADMINISTRADOR */}
      <div className="flex-1 flex items-stretch justify-center px-3 sm:px-6 md:px-8 z-10">
        <main className="bg-[#F8F9FB] w-full max-w-7xl shadow-2xl p-4 md:p-6 grid md:grid-cols-3 gap-6 items-start">
          {/* COLUMNA IZQUIERDA: FUNNEL DE CLIENTES */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3">
            <div className="flex flex-col gap-2.5 mb-3">
              <h3 className="font-bold text-[#1B1464] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#C8102E]" /> Funnel de Clientes
              </h3>

              {/* BUSCADOR GLOBAL EN TODAS LAS ETAPAS */}
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="🔍 Buscar nombre, cédula, correo o celular..."
                  className="w-full border border-slate-300 bg-[#F8F9FB] focus:bg-white rounded-xl pl-3 pr-9 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#C8102E] shadow-sm transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    title="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#C8102E] font-bold text-xs px-1"
                  >
                    ✕
                  </button>
                )}
              </div>

              {trimmedSearch ? (
                <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#1B1464]">
                  <span>Buscando en todas las etapas ({filteredClients.length})</span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-[#C8102E] hover:underline"
                  >
                    Ver por etapa
                  </button>
                </div>
              ) : (
                <select
                  value={filterStage}
                  onChange={(e) => {
                    setFilterStage(Number(e.target.value));
                    setSelectedClientId(null);
                  }}
                  className="border border-[#1B1464]/30 bg-blue-50/50 rounded-xl px-3 py-2 text-sm font-bold text-[#1B1464] cursor-pointer shadow-sm outline-none focus:border-[#C8102E]"
                >
                  {STAGES.map((s, i) => (
                    <option key={s} value={i + 1}>
                      Etapa {i + 1}: {s} ({clients.filter((c) => c.stage === i + 1).length} clientes)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredClients.length === 0 && (
              <p className="text-sm text-slate-500 p-3 bg-[#F8F9FB] rounded-xl border border-slate-200">
                {trimmedSearch
                  ? "No se encontró ningún cliente con ese dato en ninguna etapa."
                  : "No hay clientes en esta etapa del embudo."}
              </p>
            )}

            <div className="space-y-2.5 max-h-[68vh] overflow-y-auto pr-1">
              {filteredClients.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedClientId(c.id);
                    setAdminEditMode(false);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    activeClient && c.id === activeClient.id
                      ? "bg-red-50/60 border-[#C8102E] shadow-sm"
                      : c.admin_verified
                      ? "bg-emerald-50/80 border-emerald-300 hover:bg-emerald-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleClientVerified(c.id, !!c.admin_verified);
                      }}
                      title={c.admin_verified ? "Quitar marca de verificado" : "Marcar cliente como verificado"}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        c.admin_verified
                          ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                          : "bg-white border-slate-300 hover:border-emerald-500"
                      }`}
                    >
                      {c.admin_verified && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-slate-800 flex justify-between items-center gap-1">
                        <span className="truncate">{c.name}</span>
                        {c.campaign_origin && (
                          <span className="text-[10px] bg-blue-100 text-[#1B1464] px-1.5 py-0.5 rounded font-bold shrink-0">
                            {c.campaign_origin}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{c.creditType} • ${c.amount}</div>
                      {trimmedSearch && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          CC: {c.cedula} • {c.phone}
                        </div>
                      )}
                      <div className="flex justify-between items-center mt-1 gap-1">
                        <span className="text-xs font-semibold text-[#C8102E]">
                          Etapa {c.stage}: {STAGES[c.stage - 1]}
                        </span>
                        {c.admin_verified && (
                          <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> Verificado
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* COLUMNA DERECHA: DETALLES DEL CLIENTE */}
          {activeClient && (
            <div className="w-full flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col md:col-span-2">
              <h3 className="text-lg font-bold text-[#1B1464] border-b border-slate-200 pb-2 mb-4">
                Detalles del Cliente
              </h3>

              {!adminEditMode ? (
                <>
                  <div className="mb-4 flex flex-wrap justify-between items-start gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-lg font-bold text-[#1B1464]">{activeClient.name}</p>
                        <select
                          value={activeClient.campaign_origin || ""}
                          onChange={(e) => updateClientCampaign(activeClient.id, e.target.value)}
                          className="border border-[#1B1464]/30 bg-blue-50 text-[#1B1464] text-xs font-bold rounded-lg px-2.5 py-1 cursor-pointer outline-none shadow-sm"
                        >
                          <option value="">📌 Campaña: Sin asignar</option>
                          <option value="Colombia Premium">⭐ Campaña: Colombia Premium</option>
                          <option value="Negocios">💼 Campaña: Negocios</option>
                          <option value="Intención Bancaria">🏦 Campaña: Intención Bancaria</option>
                        </select>
                      </div>
                      <div className="text-sm font-semibold text-slate-700 mt-1.5 flex flex-wrap items-center gap-2">
                        <span>Cédula: {activeClient.cedula}</span> •
                        <span>Celular: {activeClient.phone}</span>
                        <a
                          href={`https://wa.me/${(activeClient.phone || "").replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-0.5 rounded-md border border-emerald-300 inline-flex items-center gap-1 shadow-sm transition-colors text-xs"
                        >
                          Contactar al WhatsApp
                        </a>
                      </div>
                      <p className="text-sm text-slate-500 mt-1">
                        {activeClient.email} • Tipo de Crédito: <strong className="text-[#1B1464]">{activeClient.creditType}</strong> • Solicitud: <strong className="text-[#C8102E]">${activeClient.amount}</strong>
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        const p = activeClient.profileData || {};
                        setAdminEditForm({
                          name: activeClient.name || "", cedula: activeClient.cedula || "", phone: activeClient.phone || "", email: activeClient.email || "", creditType: activeClient.creditType || "Libre Inversión", amount: activeClient.amount || "",
                          activity: p.activity || "Empleado", city: p.city || "", income: p.income || "", expenses: p.expenses || "", address: p.address || "",
                          contractType: p.contractType || "Término fijo", timeInCompany: p.timeInCompany || "", businessType: p.businessType || "", pensionFund: p.pensionFund || "",
                          refPersonalName: p.refPersonalName || "", refPersonalPhone: p.refPersonalPhone || "", refFamilyName: p.refFamilyName || "", refFamilyPhone: p.refFamilyPhone || ""
                        });
                        setAdminEditMode(true);
                      }}
                      className="bg-amber-100 text-amber-900 border border-amber-300 px-4 py-2 rounded-xl text-xs font-bold hover:bg-amber-200 shadow-sm flex items-center gap-1 transition-colors"
                    >
                      ✏️ MODIFICAR TODOS LOS DATOS
                    </button>
                  </div>

                  <div className="mb-4">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Cambiar Etapa del Trámite:</label>
                    <select
                      value={activeClient.stage}
                      onChange={(e) => updateClientStage(activeClient.id, e.target.value)}
                      className="border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-[#1B1464] w-full bg-white outline-none focus:border-[#C8102E]"
                    >
                      {STAGES.map((s, i) => (
                        <option key={s} value={i + 1}>Etapa {i + 1}: {s}</option>
                      ))}
                    </select>
                  </div>

                  {activeClient.profileData ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-[#F8F9FB] rounded-xl border border-slate-200 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        <p className="col-span-2 text-sm text-[#1B1464] font-bold border-b border-slate-200 pb-1 mb-1">
                          Perfil Financiero
                        </p>
                        <p><strong>Actividad:</strong> {activeClient.profileData.activity}</p>
                        <p><strong>Ciudad:</strong> {activeClient.profileData.city}</p>
                        {activeClient.profileData.activity === "Empleado" && (
                          <>
                            <p><strong>Contrato:</strong> {activeClient.profileData.contractType}</p>
                            <p><strong>Antigüedad:</strong> {activeClient.profileData.timeInCompany} años</p>
                          </>
                        )}
                        {activeClient.profileData.activity === "Independiente" && (
                          <p className="col-span-2"><strong>Negocio:</strong> {activeClient.profileData.businessType}</p>
                        )}
                        {activeClient.profileData.activity === "Pensionado" && (
                          <p className="col-span-2"><strong>Fondo:</strong> {activeClient.profileData.pensionFund}</p>
                        )}
                        <p><strong>Ingresos:</strong> ${activeClient.profileData.income}</p>
                        <p><strong>Gastos:</strong> ${activeClient.profileData.expenses}</p>
                        <p className="col-span-2"><strong>Dirección:</strong> {activeClient.profileData.address}</p>
                        <p className="col-span-2 text-[#1B1464] border-t border-slate-200 pt-2 mt-1">
                          <strong>Ref. Personal:</strong> {activeClient.profileData.refPersonalName} — Tel: {activeClient.profileData.refPersonalPhone}
                        </p>
                        <p className="col-span-2 text-[#1B1464]">
                          <strong>Ref. Familiar:</strong> {activeClient.profileData.refFamilyName} — Tel: {activeClient.profileData.refFamilyPhone}
                        </p>
                      </div>

                      <div className="p-4 bg-[#F8F9FB] rounded-xl border border-slate-200">
                        <h4 className="font-bold text-[#1B1464] text-sm mb-4">Revisión de Documentos</h4>
                        <div className="space-y-4">
                          {getRequiredDocs(activeClient.profileData.activity).map((reqDoc) => {
                            const docData = (activeClient.documents || []).find((d) => d.id === reqDoc.id);
                            const files = docData?.uploadedFiles || [];
                            const status = docData?.status || "pendiente";
                            return (
                              <div key={reqDoc.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                <p className="text-sm font-bold text-slate-800 mb-1">{reqDoc.title}</p>
                                <p className="text-xs text-slate-500 mb-3">
                                  Estado: <span className={`font-bold uppercase ${status === "aprobado" ? "text-emerald-600" : status === "correccion" ? "text-[#C8102E]" : "text-amber-600"}`}>{status}</span>
                                </p>
                                {files.length === 0 ? (
                                  <p className="text-xs text-[#C8102E] font-semibold mb-3">Pendiente por cargar</p>
                                ) : (
                                  <div className="flex flex-wrap gap-2 mb-4">
                                    {files.map((f, i) => (
                                      <a key={i} href={f.url} target="_blank" rel="noreferrer" className="bg-blue-50 text-[#1B1464] border border-blue-200 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 shadow-sm flex items-center gap-1">
                                        📄 Ver Archivo {i + 1}
                                      </a>
                                    ))}
                                  </div>
                                )}
                                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 items-center">
                                  <button onClick={() => updateDocStatus(activeClient.id, reqDoc.id, "aprobado")} className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">
                                    ✅ Aprobar
                                  </button>
                                  <button onClick={() => updateDocStatus(activeClient.id, reqDoc.id, "correccion")} className="bg-red-50 text-[#C8102E] border border-red-200 hover:bg-red-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">
                                    ❌ Pedir Corrección
                                  </button>

                                  {files.length < 10 && (
                                    <label className="cursor-pointer bg-[#1B1464] hover:bg-[#C8102E] text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm ml-auto">
                                      <Upload className="w-3.5 h-3.5" /> Subir archivo por el cliente
                                      <input type="file" accept=".pdf, .jpg, .jpeg, .png, .heic, .doc, .docx" className="hidden" onChange={(e) => handleFileUpload(activeClient.id, reqDoc.id, e.target.files[0])} />
                                    </label>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50 text-amber-900 rounded-xl text-sm font-semibold border border-amber-200 my-4 flex flex-col gap-3">
                      <p>⚠️ El cliente aún no ha guardado su perfil financiero.</p>
                      <button
                        onClick={() => {
                          setAdminEditForm({
                            name: activeClient.name || "", cedula: activeClient.cedula || "", phone: activeClient.phone || "", email: activeClient.email || "", creditType: activeClient.creditType || "Libre Inversión", amount: activeClient.amount || "",
                            activity: "Empleado", city: "", income: "", expenses: "", address: "",
                            contractType: "Término fijo", timeInCompany: "", businessType: "", pensionFund: "",
                            refPersonalName: "", refPersonalPhone: "", refFamilyName: "", refFamilyPhone: ""
                          });
                          setAdminEditMode(true);
                        }}
                        className="bg-amber-200 text-amber-950 px-4 py-2 rounded-lg font-bold w-fit hover:bg-amber-300 transition-colors text-xs shadow-sm"
                      >
                        Crear Perfil Manualmente
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={(e) => handleAdminSave(activeClient.id, e)} className="bg-amber-50 p-5 rounded-xl border border-amber-300 mb-6 shadow-inner space-y-4">
                  <div className="flex justify-between items-center border-b border-amber-200 pb-2">
                    <h4 className="font-bold text-amber-900 text-lg">✏️ Modo Edición Total</h4>
                    <button type="button" onClick={() => setAdminEditMode(false)} className="text-[#C8102E] font-bold hover:underline text-sm">
                      ❌ Cancelar
                    </button>
                  </div>

                  <div>
                    <p className="font-bold text-[#1B1464] text-xs uppercase mb-2">1. Datos Básicos y Contacto</p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div><label className="font-bold text-slate-700">Nombre Completo</label><input type="text" required value={adminEditForm.name || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, name: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Cédula</label><input type="text" required value={adminEditForm.cedula || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, cedula: e.target.value.replace(/\D/g, "") })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Correo Electrónico</label><input type="email" required value={adminEditForm.email || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, email: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Celular</label><input type="text" required value={adminEditForm.phone || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, phone: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Tipo de Crédito</label><select value={adminEditForm.creditType || "Libre Inversión"} onChange={(e) => setAdminEditForm({ ...adminEditForm, creditType: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white"><option>Libre Inversión</option><option>Crédito Hipotecario</option><option>Compra de Cartera</option><option>Crédito Vehículo</option></select></div>
                      <div><label className="font-bold text-slate-700">Monto Solicitado</label><input type="text" required value={adminEditForm.amount || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, amount: formatMoney(e.target.value) })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-amber-200">
                    <p className="font-bold text-[#1B1464] text-xs uppercase mb-2">2. Perfil Financiero</p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div><label className="font-bold text-slate-700">Actividad</label><select value={adminEditForm.activity || "Empleado"} onChange={(e) => setAdminEditForm({ ...adminEditForm, activity: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white"><option>Empleado</option><option>Independiente</option><option>Pensionado</option></select></div>
                      <div><label className="font-bold text-slate-700">Ciudad</label><input type="text" value={adminEditForm.city || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, city: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      {adminEditForm.activity === "Empleado" && (
                        <>
                          <div><label className="font-bold text-slate-700">Tipo contrato</label><select value={adminEditForm.contractType || "Término fijo"} onChange={(e) => setAdminEditForm({ ...adminEditForm, contractType: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white"><option>Término fijo</option><option>Indefinido</option><option>Obra labor</option></select></div>
                          <div><label className="font-bold text-slate-700">Antigüedad (años)</label><input type="text" value={adminEditForm.timeInCompany || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, timeInCompany: e.target.value.replace(/\D/g, "") })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                        </>
                      )}
                      {adminEditForm.activity === "Independiente" && (
                        <div className="col-span-2"><label className="font-bold text-slate-700">Negocio</label><input type="text" value={adminEditForm.businessType || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, businessType: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      )}
                      {adminEditForm.activity === "Pensionado" && (
                        <div className="col-span-2"><label className="font-bold text-slate-700">Fondo Pensión</label><input type="text" value={adminEditForm.pensionFund || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, pensionFund: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      )}
                      <div><label className="font-bold text-slate-700">Ingresos Mensuales</label><input type="text" value={adminEditForm.income || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, income: formatMoney(e.target.value) })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Gastos Mensuales</label><input type="text" value={adminEditForm.expenses || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, expenses: formatMoney(e.target.value) })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div className="col-span-2"><label className="font-bold text-slate-700">Dirección Exacta</label><input type="text" value={adminEditForm.address || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, address: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Ref. Personal (Nombre)</label><input type="text" value={adminEditForm.refPersonalName || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, refPersonalName: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Teléfono Ref. Personal</label><input type="text" value={adminEditForm.refPersonalPhone || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, refPersonalPhone: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Ref. Familiar (Nombre)</label><input type="text" value={adminEditForm.refFamilyName || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, refFamilyName: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                      <div><label className="font-bold text-slate-700">Teléfono Ref. Familiar</label><input type="text" value={adminEditForm.refFamilyPhone || ""} onChange={(e) => setAdminEditForm({ ...adminEditForm, refFamilyPhone: e.target.value })} className="w-full border border-slate-300 p-2 rounded-lg bg-white" /></div>
                    </div>
                  </div>

                  <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-sm transition-colors text-sm uppercase mt-4">
                    ✅ Guardar todos los cambios en la Nube
                  </button>
                </form>
              )}

              <div className="space-y-2 pt-4 mt-6 border-t border-slate-200">
                <h4 className="font-bold text-sm text-[#1B1464]">Enviar Actualización al Cliente</h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNotice}
                    onChange={(e) => setNewNotice(e.target.value)}
                    placeholder="Ej. Tu solicitud ya fue radicada..."
                    className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1B1464]"
                  />
                  <button
                    onClick={() => sendNotification(activeClient.id)}
                    className="bg-[#3E434B] hover:bg-[#C8102E] text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <Send className="w-4 h-4" /> Enviar
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}