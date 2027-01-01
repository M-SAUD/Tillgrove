import {useSyncExternalStore} from 'react';

export const languages = {en:'English', si:'සිංහල', ta:'தமிழ்', de:'Deutsch', es:'Español', fr:'Français'};
type Language = keyof typeof languages;
const key = 'tillgrove:language';
export function language(): Language {
  const value = localStorage.getItem(key) ?? 'en';
  return Object.hasOwn(languages,value) ? value as Language : 'en';
}
export function setLanguage(value: string) {
  if (!Object.hasOwn(languages,value)) return;
  localStorage.setItem(key,value);
  document.documentElement.lang=value;
  window.dispatchEvent(new Event(key));
}
function subscribe(fn:()=>void) {
  window.addEventListener(key,fn);
  return ()=>window.removeEventListener(key,fn);
}
const words: Record<string,readonly [string,string,string,string,string]> = {
  'Language':['භාෂාව','மொழி','Sprache','Idioma','Langue'],
  'Settings':['සැකසුම්','அமைப்புகள்','Einstellungen','Configuración','Paramètres'],
  'Workspace':['වැඩබිම','பணியிடம்','Arbeitsbereich','Espacio de trabajo','Espace de travail'],
  'New workspace':['නව වැඩබිම','புதிய பணியிடம்','Neuer Arbeitsbereich','Nuevo espacio','Nouvel espace'],
  'Workspace name':['වැඩබිමේ නම','பணியிடப் பெயர்','Name des Arbeitsbereichs','Nombre del espacio','Nom de l’espace'],
  'Workspace purpose':['අරමුණ','பணியிட நோக்கம்','Verwendungszweck','Finalidad','Usage'],
  'Choose a purpose':['අරමුණ තෝරන්න','நோக்கத்தைத் தேர்ந்தெடுக்கவும்','Zweck wählen','Elegir finalidad','Choisir un usage'],
  'Create workspace':['වැඩබිම සාදන්න','பணியிடத்தை உருவாக்கு','Arbeitsbereich erstellen','Crear espacio','Créer l’espace'],
  'Personal':['පුද්ගලික','தனிப்பட்ட','Privat','Personal','Personnel'],
  'Business':['ව්‍යාපාරික','வணிகம்','Geschäftlich','Empresa','Entreprise'],
  'Default currency':['පෙරනිමි මුදල් ඒකකය','இயல்புநிலை நாணயம்','Standardwährung','Moneda predeterminada','Devise par défaut'],
  'Currency':['මුදල් ඒකකය','நாணயம்','Währung','Moneda','Devise'],
  'Timezone':['වේලා කලාපය','நேர மண்டலம்','Zeitzone','Zona horaria','Fuseau horaire'],
  'Fiscal year starts':['මූල්‍ය වර්ෂයේ ආරම්භය','நிதியாண்டின் தொடக்கம்','Geschäftsjahresbeginn','Inicio del año fiscal','Début de l’exercice'],
  'Currencies':['මුදල් ඒකක','நாணயங்கள்','Währungen','Monedas','Devises'],
  'Appearance & security':['පෙනුම සහ ආරක්ෂාව','தோற்றமும் பாதுகாப்பும்','Darstellung und Sicherheit','Aspecto y seguridad','Apparence et sécurité'],
  'Backup & cloud':['උපස්ථ සහ වලාකුළු සේවාව','காப்புப்பிரதி மற்றும் மேகம்','Sicherung und Cloud','Copias y nube','Sauvegarde et cloud'],
  'Overview':['දළ විශ්ලේෂණය','கண்ணோட்டம்','Übersicht','Resumen','Aperçu'],
  'Dashboard':['පාලක පුවරුව','முகப்பு','Übersicht','Panel','Tableau de bord'],
  'Transactions':['ගනුදෙනු','பரிவர்த்தனைகள்','Transaktionen','Transacciones','Transactions'],
  'Accounts':['ගිණුම්','கணக்குகள்','Konten','Cuentas','Comptes'],
  'Categories':['ප්‍රවර්ග','வகைகள்','Kategorien','Categorías','Catégories'],
  'Contacts':['සම්බන්ධතා','தொடர்புகள்','Kontakte','Contactos','Contacts'],
  'Reports':['වාර්තා','அறிக்கைகள்','Berichte','Informes','Rapports'],
  'Budgets':['අයවැය','வரவுசெலவுத் திட்டங்கள்','Budgets','Presupuestos','Budgets'],
  'Invoices':['ඉන්වොයිසි','விலைப்பட்டியல்கள்','Ausgangsrechnungen','Facturas emitidas','Factures clients'],
  'Bills':['බිල්පත්','செலவுப் பட்டியல்கள்','Eingangsrechnungen','Facturas recibidas','Factures fournisseurs'],
  'Recurring':['පුනරාවර්තන','தொடர் பதிவுகள்','Wiederkehrend','Recurrentes','Récurrents'],
  'Next payment due':['මීළඟ ගෙවීම','அடுத்த கட்டணம்','Nächste Zahlung','Próximo pago','Prochain paiement'],
  'No upcoming payments':['ඉදිරි ගෙවීම් නැත','வரவிருக்கும் கட்டணங்கள் இல்லை','Keine anstehenden Zahlungen','Sin pagos próximos','Aucun paiement à venir'],
  'Cancel':['අවලංගු කරන්න','ரத்துசெய்','Abbrechen','Cancelar','Annuler'],
  'Continue':['ඉදිරියට','தொடரவும்','Weiter','Continuar','Continuer'],
  'Save':['සුරකින්න','சேமி','Speichern','Guardar','Enregistrer'],
};
const indices = {si:0,ta:1,de:2,es:3,fr:4} as const;
export function t(text:string) {
  const code=language();
  return code==='en' ? text : words[text]?.[indices[code]] ?? text;
}
export function useLanguage() {return useSyncExternalStore(subscribe,language);}
