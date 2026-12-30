// Strings for the settings menu and the Display Settings page (NL + EN).

import type { Lang } from './translations'
import type { ColorKey, MetricKey, PresetChoice } from '../appearance/model'
import type { CheckId } from '../appearance/contrast'
import type { PhotoError } from '../appearance/photoStore'

export type PreviewId = 'dashboard' | 'kanban' | 'card' | 'sidebar'
export type SectionId = 'photo' | 'colors' | 'typography' | 'icons' | 'cards'

interface Labelled { label: string; hint: string }

export interface DisplaySettingsStrings {
  menu: {
    title: string
    open: string
    close: string
    display: Labelled
    assistant: Labelled
  }
  page: {
    eyebrow: string
    title: string
    intro: string
    themeLegend: string
    light: string
    dark: string
    activeInApp: string
    presetLegend: string
    presetNote: string
    linkMetrics: Labelled
    linkedNote: string
    separateNote: (theme: string) => string
  }
  presets: Record<PresetChoice, Labelled>
  sections: Record<SectionId, Labelled>
  photo: {
    none: string
    choose: string
    replace: string
    remove: string
    busy: string
    missing: string
    tint: Labelled
    blur: Labelled
    errors: Record<PhotoError, string>
  }
  colors: Record<ColorKey, Labelled>
  metrics: Record<MetricKey, Labelled>
  weights: Record<number, string>
  hexLabel: (field: string) => string
  pickerLabel: (field: string) => string
  hexInvalid: string
  actions: {
    save: string
    cancel: string
    resetTheme: (theme: string) => string
    resetAll: string
    saved: string
    unsaved: string
    noChanges: string
    saveError: string
    resetNote: string
    leaveWarning: string
  }
  preview: {
    title: string
    selectorLabel: string
    options: Record<PreviewId, string>
    sampleNote: string
    editing: string
    frameTitle: (preview: string, theme: string) => string
  }
  contrast: {
    title: (theme: string) => string
    allGood: string
    ratio: (ratio: string, min: string) => string
    issues: Record<CheckId, string>
  }
}

const nl: DisplaySettingsStrings = {
  menu: {
    title: 'Instellingen',
    open: 'Instellingen openen',
    close: 'Instellingen sluiten',
    display: { label: 'Weergave-instellingen', hint: 'Achtergrondfoto, kleuren, tekstgrootte en kaarten' },
    assistant: { label: 'ECHO-assistent', hint: 'Afgeronde taken als AI-context' },
  },
  page: {
    eyebrow: 'Instellingen',
    title: 'Weergave-instellingen',
    intro: 'Pas de weergave van ECHO aan. Elke wijziging zie je meteen in de voorbeelden rechts; ECHO zelf verandert pas als je opslaat.',
    themeLegend: 'Thema dat je bewerkt',
    light: 'Lichte modus',
    dark: 'Donkere modus',
    activeInApp: 'actief in de app',
    presetLegend: 'Voorinstelling',
    presetNote: 'Een voorinstelling vult beide thema’s. Daarna kun je alles verder aanpassen.',
    linkMetrics: { label: 'Groottes en afstanden gelden voor beide thema’s', hint: 'Tekstgrootte, iconen, randen en afstanden zijn dan in licht en donker gelijk. Kleuren blijven altijd per thema.' },
    linkedNote: 'Deze waarden gelden voor beide thema’s.',
    separateNote: (theme) => `Deze waarden gelden alleen voor de ${theme}.`,
  },
  presets: {
    echo: { label: 'ECHO Standaard', hint: 'De standaard ECHO-stijl' },
    contrast: { label: 'Hoog contrast', hint: 'Sterke tekst, duidelijke randen en vlakken' },
    soft: { label: 'Zacht licht', hint: 'Warm en rustig' },
    deep: { label: 'Diep donker', hint: 'Extra donkere achtergronden' },
    custom: { label: 'Aangepast', hint: 'Je eigen combinatie' },
  },
  sections: {
    photo: { label: 'Achtergrondfoto', hint: 'Eén foto achter heel ECHO, in beide thema’s. De foto blijft in deze browser en wordt nergens naartoe gestuurd.' },
    colors: { label: 'Kleuren en vlakken', hint: 'Achtergronden, tekst, iconen, randen en knoppen.' },
    typography: { label: 'Typografie', hint: 'Maak tekst groter of zwaarder zonder de hele browser in te zoomen.' },
    icons: { label: 'Iconen', hint: 'Grootte en dikte van iconen in de zijbalk en het weer.' },
    cards: { label: 'Kaarten en scheiding', hint: 'Randen, schaduw en afstanden tussen vlakken.' },
  },
  photo: {
    none: 'Geen foto',
    choose: 'Foto kiezen',
    replace: 'Andere foto kiezen',
    remove: 'Foto verwijderen',
    busy: 'Foto verwerken…',
    missing: 'Deze foto staat niet meer in deze browser. Kies hem opnieuw.',
    tint: { label: 'Kleurlaag over de foto', hint: 'Hoger is rustiger; gebruikt de achtergrondkleur van het thema' },
    blur: { label: 'Vervaging', hint: 'Maakt een drukke foto rustiger' },
    errors: {
      type: 'Kies een JPG-, PNG-, WebP- of AVIF-foto.',
      size: 'Deze foto is te groot (maximaal 40 MB).',
      read: 'Deze foto kan niet worden gelezen. Probeer een andere.',
    },
  },
  colors: {
    appBg: { label: 'Achtergrond app', hint: 'Achter alle pagina’s, ook het Kanbanbord' },
    dashboardBg: { label: 'Achtergrond Dashboard', hint: 'Achter de widgets op Home' },
    cardBg: { label: 'Widgets en kaarten', hint: 'Weer, Agenda, Terminal, Hue en menu’s' },
    kanbanListBg: { label: 'Kanbanlijsten', hint: 'De kolommen op het bord' },
    kanbanCardBg: { label: 'Kanbantaken', hint: 'De taakkaarten in een lijst' },
    sidebarBg: { label: 'Zijbalk', hint: 'Navigatie links' },
    textPrimary: { label: 'Hoofdtekst', hint: 'Normale tekst en waarden' },
    textSecondary: { label: 'Secundaire tekst', hint: 'Omschrijvingen, datums en labels' },
    heading: { label: 'Titels en koppen', hint: 'Widgetkoppen, lijstnamen en kaarttitels' },
    icon: { label: 'Iconen', hint: 'Zijbalk- en actie-iconen' },
    accent: { label: 'Accentkleur', hint: 'Actieve keuzes, selectie en links' },
    border: { label: 'Randen en scheidingslijnen', hint: 'Omlijning van kaarten en lijsten' },
    buttonBg: { label: 'Knop: achtergrond', hint: 'Primaire knoppen zoals Opslaan en Toevoegen' },
    buttonText: { label: 'Knop: tekst', hint: 'Tekst op primaire knoppen' },
  },
  metrics: {
    fontScale: { label: 'Algemene tekstgrootte', hint: 'Vergroot of verklein alle tekst tegelijk' },
    headingSize: { label: 'Koppen en titels', hint: 'Widgetkoppen en lijstnamen' },
    cardTitleSize: { label: 'Kaarttitels', hint: 'Taaktitels, afspraken en lampnamen' },
    bodySize: { label: 'Lopende tekst', hint: 'Normale tekst, zoals in de Terminal' },
    contextSize: { label: 'Kaartomschrijving', hint: 'Context en omschrijving op taakkaarten' },
    secondarySize: { label: 'Secundaire tekst', hint: 'Datums, labels en metagegevens' },
    textWeight: { label: 'Tekstdikte', hint: 'Dikte van normale tekst' },
    headingWeight: { label: 'Dikte van koppen', hint: 'Koppen en kaarttitels' },
    lineHeight: { label: 'Regelafstand', hint: 'Ruimte tussen tekstregels' },
    iconScale: { label: 'Algemene icoongrootte', hint: 'Vergroot of verklein alle iconen' },
    weatherIconSize: { label: 'Weericonen', hint: 'Iconen in de weekweergave' },
    sidebarIconSize: { label: 'Zijbalkiconen', hint: 'Navigatie en instellingen' },
    iconStroke: { label: 'Lijndikte iconen', hint: 'Waar ondersteund: pijlen, info-iconen en zijbalksymbolen' },
    iconWell: { label: 'Achtergrond achter weericonen', hint: 'Maakt witte wolken beter zichtbaar' },
    borderWidth: { label: 'Randdikte', hint: 'Omlijning van kaarten, lijsten en tegels' },
    radius: { label: 'Afgeronde hoeken', hint: 'Hoekafronding van kaarten' },
    shadow: { label: 'Schaduw', hint: 'Diepte van kaarten en lijsten' },
    cardPadding: { label: 'Binnenruimte kaarten', hint: 'Ruimte binnen widgets (taakkaarten iets minder)' },
    cardGap: { label: 'Afstand tussen kaarten', hint: 'Tussen taakkaarten en weerdagen' },
    widgetGap: { label: 'Afstand tussen widgets', hint: 'Tussen de blokken op het Dashboard' },
    dividerStrength: { label: 'Zichtbaarheid scheidingslijnen', hint: 'Lijnen binnen kaarten, zoals boven de omschrijving' },
    listGap: { label: 'Afstand tussen lijsten', hint: 'Tussen de kolommen op het Kanbanbord' },
  },
  weights: { 300: 'Licht', 400: 'Normaal', 500: 'Medium', 600: 'Halfvet', 700: 'Vet', 800: 'Extra vet' },
  hexLabel: (field) => `HEX-waarde voor ${field}`,
  pickerLabel: (field) => `Kleurkiezer voor ${field}`,
  hexInvalid: 'Gebruik een HEX-kleur, bijvoorbeeld #1a2b3c.',
  actions: {
    save: 'Wijzigingen opslaan',
    cancel: 'Annuleren',
    resetTheme: (theme) => `${theme} herstellen`,
    resetAll: 'Alle standaardwaarden herstellen',
    saved: 'Opgeslagen',
    unsaved: 'Niet-opgeslagen wijzigingen',
    noChanges: 'Geen wijzigingen',
    saveError: 'Opslaan is niet gelukt: de browseropslag is vol of staat uit.',
    resetNote: 'Herstellen past eerst alleen de voorbeelden aan. Sla op om het door te voeren.',
    leaveWarning: 'Je hebt niet-opgeslagen weergave-instellingen.',
  },
  preview: {
    title: 'Live voorbeeld',
    selectorLabel: 'Kies een voorbeeld',
    options: { dashboard: 'Dashboard Home', kanban: 'Kanbanbord', card: 'Kaartdetails', sidebar: 'Zijbalk en navigatie' },
    sampleNote: 'Voorbeeldgegevens. De voorbeelden zijn niet gekoppeld aan je bord, agenda, lampen of ECHO.',
    editing: 'Wordt bewerkt',
    frameTitle: (preview, theme) => `Voorbeeld: ${preview}, ${theme}`,
  },
  contrast: {
    title: (theme) => `Leesbaarheid ${theme}`,
    allGood: 'Alle gecontroleerde combinaties zijn goed leesbaar (WCAG AA).',
    ratio: (ratio, min) => `${ratio}:1, aanbevolen minimaal ${min}:1`,
    issues: {
      textOnCard: 'Hoofdtekst op widgets is moeilijk leesbaar',
      secondaryOnCard: 'Secundaire tekst op widgets is moeilijk leesbaar',
      headingOnCard: 'Koppen op widgets zijn moeilijk leesbaar',
      textOnDashboard: 'Tekst op de Dashboard-achtergrond (begroeting en klok) is moeilijk leesbaar',
      headingOnApp: 'Paginatitels op de app-achtergrond zijn moeilijk leesbaar',
      textOnKanbanCard: 'Titels op taakkaarten zijn moeilijk leesbaar',
      secondaryOnKanbanCard: 'Omschrijvingen op taakkaarten zijn moeilijk leesbaar',
      headingOnKanbanList: 'Lijstnamen zijn moeilijk leesbaar',
      secondaryOnKanbanList: 'Secundaire tekst in lijsten is moeilijk leesbaar',
      textOnSidebar: 'Tekst in de zijbalk is moeilijk leesbaar',
      secondaryOnSidebar: 'Navigatielabels in de zijbalk zijn moeilijk leesbaar',
      iconOnCard: 'Iconen op widgets vallen weg',
      iconOnSidebar: 'Iconen in de zijbalk vallen weg',
      accentOnCard: 'Accentkleur valt weg op widgets',
      buttonText: 'Tekst op knoppen is moeilijk leesbaar',
      buttonOnCard: 'Knoppen vallen weg op widgets',
      cardSeparation: 'Widgets zijn nauwelijks te onderscheiden van de Dashboard-achtergrond',
      kanbanSeparation: 'Taakkaarten zijn nauwelijks te onderscheiden van hun lijst',
    },
  },
}

const en: DisplaySettingsStrings = {
  menu: {
    title: 'Settings',
    open: 'Open settings',
    close: 'Close settings',
    display: { label: 'Display Settings', hint: 'Background photo, colours, text size and cards' },
    assistant: { label: 'ECHO assistant', hint: 'Completed tasks as AI context' },
  },
  page: {
    eyebrow: 'Settings',
    title: 'Display Settings',
    intro: 'Customise how ECHO looks. Every change shows immediately in the previews on the right; ECHO itself only changes when you save.',
    themeLegend: 'Theme you are editing',
    light: 'Light mode',
    dark: 'Dark mode',
    activeInApp: 'active in the app',
    presetLegend: 'Preset',
    presetNote: 'A preset fills both themes. You can fine-tune everything afterwards.',
    linkMetrics: { label: 'Sizes and spacing apply to both themes', hint: 'Text size, icons, borders and spacing are then the same in light and dark. Colours are always per theme.' },
    linkedNote: 'These values apply to both themes.',
    separateNote: (theme) => `These values only apply to ${theme.toLowerCase()}.`,
  },
  presets: {
    echo: { label: 'ECHO Default', hint: 'The standard ECHO style' },
    contrast: { label: 'High Contrast', hint: 'Strong text, clear borders and surfaces' },
    soft: { label: 'Soft Light', hint: 'Warm and calm' },
    deep: { label: 'Deep Dark', hint: 'Extra dark backgrounds' },
    custom: { label: 'Custom', hint: 'Your own combination' },
  },
  sections: {
    photo: { label: 'Background photo', hint: 'One photo behind all of ECHO, in both themes. It stays in this browser and is not sent anywhere.' },
    colors: { label: 'Colours and surfaces', hint: 'Backgrounds, text, icons, borders and buttons.' },
    typography: { label: 'Typography', hint: 'Make text larger or bolder without zooming the whole browser.' },
    icons: { label: 'Icons', hint: 'Size and weight of sidebar and weather icons.' },
    cards: { label: 'Cards and separation', hint: 'Borders, shadows and spacing between surfaces.' },
  },
  photo: {
    none: 'No photo',
    choose: 'Choose photo',
    replace: 'Choose another photo',
    remove: 'Remove photo',
    busy: 'Processing photo…',
    missing: 'This photo is no longer in this browser. Please choose it again.',
    tint: { label: 'Colour layer over the photo', hint: 'Higher is calmer; uses the theme’s background colour' },
    blur: { label: 'Blur', hint: 'Makes a busy photo calmer' },
    errors: {
      type: 'Choose a JPG, PNG, WebP or AVIF photo.',
      size: 'This photo is too large (40 MB maximum).',
      read: 'This photo cannot be read. Please try another one.',
    },
  },
  colors: {
    appBg: { label: 'App background', hint: 'Behind every page, including the Kanban board' },
    dashboardBg: { label: 'Dashboard background', hint: 'Behind the widgets on Home' },
    cardBg: { label: 'Widgets and cards', hint: 'Weather, Calendar, Terminal, Hue and menus' },
    kanbanListBg: { label: 'Kanban lists', hint: 'The columns on the board' },
    kanbanCardBg: { label: 'Kanban tasks', hint: 'The task cards in a list' },
    sidebarBg: { label: 'Sidebar', hint: 'Navigation on the left' },
    textPrimary: { label: 'Primary text', hint: 'Normal text and values' },
    textSecondary: { label: 'Secondary text', hint: 'Descriptions, dates and labels' },
    heading: { label: 'Titles and headings', hint: 'Widget headings, list names and card titles' },
    icon: { label: 'Icons', hint: 'Sidebar and action icons' },
    accent: { label: 'Accent colour', hint: 'Active choices, selection and links' },
    border: { label: 'Borders and dividers', hint: 'Outline of cards and lists' },
    buttonBg: { label: 'Button background', hint: 'Primary buttons such as Save and Add' },
    buttonText: { label: 'Button text', hint: 'Text on primary buttons' },
  },
  metrics: {
    fontScale: { label: 'Global text size', hint: 'Scales all text at once' },
    headingSize: { label: 'Headings and titles', hint: 'Widget headings and list names' },
    cardTitleSize: { label: 'Card titles', hint: 'Task titles, events and light names' },
    bodySize: { label: 'Body text', hint: 'Normal text, such as in the Terminal' },
    contextSize: { label: 'Card description', hint: 'Context and description on task cards' },
    secondarySize: { label: 'Secondary text', hint: 'Dates, labels and metadata' },
    textWeight: { label: 'Text weight', hint: 'Weight of normal text' },
    headingWeight: { label: 'Heading weight', hint: 'Headings and card titles' },
    lineHeight: { label: 'Line height', hint: 'Space between lines of text' },
    iconScale: { label: 'Global icon size', hint: 'Scales all icons' },
    weatherIconSize: { label: 'Weather icons', hint: 'Icons in the week view' },
    sidebarIconSize: { label: 'Sidebar icons', hint: 'Navigation and settings' },
    iconStroke: { label: 'Icon stroke', hint: 'Where supported: arrows, info icons and sidebar symbols' },
    iconWell: { label: 'Weather icon background', hint: 'Makes white clouds easier to see' },
    borderWidth: { label: 'Border thickness', hint: 'Outline of cards, lists and tiles' },
    radius: { label: 'Corner radius', hint: 'Rounding of cards' },
    shadow: { label: 'Shadow', hint: 'Depth of cards and lists' },
    cardPadding: { label: 'Card padding', hint: 'Space inside widgets (task cards slightly less)' },
    cardGap: { label: 'Space between cards', hint: 'Between task cards and weather days' },
    widgetGap: { label: 'Space between widgets', hint: 'Between the blocks on the Dashboard' },
    dividerStrength: { label: 'Divider visibility', hint: 'Lines inside cards, such as above the description' },
    listGap: { label: 'Space between lists', hint: 'Between the columns on the Kanban board' },
  },
  weights: { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold' },
  hexLabel: (field) => `HEX value for ${field}`,
  pickerLabel: (field) => `Colour picker for ${field}`,
  hexInvalid: 'Use a HEX colour, for example #1a2b3c.',
  actions: {
    save: 'Save changes',
    cancel: 'Cancel',
    resetTheme: (theme) => `Reset ${theme.toLowerCase()}`,
    resetAll: 'Restore all defaults',
    saved: 'Saved',
    unsaved: 'Unsaved changes',
    noChanges: 'No changes',
    saveError: 'Saving failed: browser storage is full or turned off.',
    resetNote: 'Resetting only changes the previews at first. Save to apply it.',
    leaveWarning: 'You have unsaved display settings.',
  },
  preview: {
    title: 'Live preview',
    selectorLabel: 'Choose a preview',
    options: { dashboard: 'Dashboard Home', kanban: 'Kanban Board', card: 'Card details', sidebar: 'Sidebar and navigation' },
    sampleNote: 'Sample data. The previews are not connected to your board, calendar, lights or ECHO.',
    editing: 'Editing',
    frameTitle: (preview, theme) => `Preview: ${preview}, ${theme}`,
  },
  contrast: {
    title: (theme) => `Readability, ${theme.toLowerCase()}`,
    allGood: 'All checked combinations are easy to read (WCAG AA).',
    ratio: (ratio, min) => `${ratio}:1, recommended at least ${min}:1`,
    issues: {
      textOnCard: 'Primary text on widgets is hard to read',
      secondaryOnCard: 'Secondary text on widgets is hard to read',
      headingOnCard: 'Headings on widgets are hard to read',
      textOnDashboard: 'Text on the Dashboard background (greeting and clock) is hard to read',
      headingOnApp: 'Page titles on the app background are hard to read',
      textOnKanbanCard: 'Titles on task cards are hard to read',
      secondaryOnKanbanCard: 'Descriptions on task cards are hard to read',
      headingOnKanbanList: 'List names are hard to read',
      secondaryOnKanbanList: 'Secondary text in lists is hard to read',
      textOnSidebar: 'Text in the sidebar is hard to read',
      secondaryOnSidebar: 'Navigation labels in the sidebar are hard to read',
      iconOnCard: 'Icons on widgets are hard to see',
      iconOnSidebar: 'Sidebar icons are hard to see',
      accentOnCard: 'The accent colour is hard to see on widgets',
      buttonText: 'Text on buttons is hard to read',
      buttonOnCard: 'Buttons are hard to see on widgets',
      cardSeparation: 'Widgets barely stand out from the Dashboard background',
      kanbanSeparation: 'Task cards barely stand out from their list',
    },
  },
}

export const displaySettingsStrings: Record<Lang, DisplaySettingsStrings> = { nl, en }
