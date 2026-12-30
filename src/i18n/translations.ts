export type Lang = 'nl' | 'en'

export interface Translations {
  weather: string
  echoTerminal: string
  greetings: {
    night: string
    morning: string
    afternoon: string
    evening: string
  }
  attribution: string
  updated: string
  humidity: string
  feelsLike: string
  wind: string
  rain: string
  sun: string
  askEcho: string
  echoReady: string
  ready: string
  home: string
  dark: string
  light: string
  today: string
  tomorrow: string
  days: Record<string, string>       // short abbreviations (MON / MA)
  daysFull: Record<string, string>   // full names (Monday / Maandag)
  weatherView: WeatherViewStrings
}

export interface WeatherViewStrings {
  locale: string
  viewLabel: string
  week: string
  month: string
  prevWeek: string
  nextWeek: string
  prevMonth: string
  nextMonth: string
  noHistory: string
  forecastUntil: (date: string) => string
  forecastEnds: string
  noForecast: string
  noForecastShort: string
  outlookShort: string
  legendForecast: string
  legendTrend: string
  pastNoData: string
  now: string
  max: string
  min: string
  rainChance: string
  rainAmount: string
  sunChance: string
  wind: string
  outlookTitle: (range: string) => string
  outlookNote: string
  errorTitle: string
  errorBody: string
  retry: string
  selectDay: (date: string) => string
  liveLabel: string
  station: string
}

export const translations: Record<Lang, Translations> = {
  en: {
    weather: 'Weather',
    echoTerminal: 'Echo Terminal',
    greetings: {
      night: 'Good night',
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
    },
    attribution: 'Buienradar.nl',
    updated: 'Updated',
    humidity: 'Humidity',
    feelsLike: 'Feels like',
    wind: 'Wind',
    rain: 'Rain',
    sun: 'Sun',
    askEcho: 'Ask Echo anything...',
    echoReady: 'Echo terminal ready. Ask me anything about your day.',
    ready: 'Ready',
    home: 'Home',
    dark: 'Dark',
    light: 'Light',
    today: 'Today',
    tomorrow: 'Tomorrow',
    days: {
      Mon: 'MON', Tue: 'TUE', Wed: 'WED', Thu: 'THU',
      Fri: 'FRI', Sat: 'SAT', Sun: 'SUN',
    },
    daysFull: {
      Mon: 'Monday', Tue: 'Tuesday',  Wed: 'Wednesday', Thu: 'Thursday',
      Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday',
    },
    weatherView: {
      locale: 'en-GB',
      viewLabel: 'Weather view',
      week: 'Week',
      month: 'Month',
      prevWeek: 'Previous week',
      nextWeek: 'Next week',
      prevMonth: 'Previous month',
      nextMonth: 'Next month',
      noHistory: 'Buienradar does not provide historical weather.',
      forecastUntil: (date) => `Forecast available until ${date}.`,
      forecastEnds: 'No forecast beyond this period yet.',
      noForecast: 'No forecast yet',
      noForecastShort: 'No data',
      outlookShort: 'Trend only',
      legendForecast: 'Daily forecast',
      legendTrend: 'Trend only',
      pastNoData: 'No history',
      now: 'Now',
      max: 'Max',
      min: 'Min',
      rainChance: 'Chance of rain',
      rainAmount: 'Rainfall',
      sunChance: 'Chance of sun',
      wind: 'Wind',
      outlookTitle: (range) => `Outlook ${range}`,
      outlookNote: 'Trend from Buienradar, no daily figures.',
      errorTitle: 'Weather unavailable',
      errorBody: 'Buienradar could not be reached. No sample data is shown.',
      retry: 'Try again',
      selectDay: (date) => `Show details for ${date}`,
      liveLabel: 'LIVE',
      station: 'Station',
    },
  },
  nl: {
    weather: 'Weer',
    echoTerminal: 'Echo Terminal',
    greetings: {
      night: 'Goedenacht',
      morning: 'Goedemorgen',
      afternoon: 'Goedemiddag',
      evening: 'Goedenavond',
    },
    attribution: 'Buienradar.nl',
    updated: 'Bijgewerkt',
    humidity: 'Vochtigheid',
    feelsLike: 'Voelt als',
    wind: 'Wind',
    rain: 'Regen',
    sun: 'Zon',
    askEcho: 'Vraag Echo iets...',
    echoReady: 'Echo terminal gereed. Stel me een vraag over je dag.',
    ready: 'Gereed',
    home: 'Home',
    dark: 'Donker',
    light: 'Licht',
    today: 'Vandaag',
    tomorrow: 'Morgen',
    days: {
      Mon: 'MA', Tue: 'DI', Wed: 'WO', Thu: 'DO',
      Fri: 'VR', Sat: 'ZAT', Sun: 'ZO',
    },
    daysFull: {
      Mon: 'Maandag', Tue: 'Dinsdag',  Wed: 'Woensdag', Thu: 'Donderdag',
      Fri: 'Vrijdag', Sat: 'Zaterdag', Sun: 'Zondag',
    },
    weatherView: {
      locale: 'nl-NL',
      viewLabel: 'Weerweergave',
      week: 'Week',
      month: 'Maand',
      prevWeek: 'Vorige week',
      nextWeek: 'Volgende week',
      prevMonth: 'Vorige maand',
      nextMonth: 'Volgende maand',
      noHistory: 'Buienradar levert geen historische weergegevens.',
      forecastUntil: (date) => `Verwachting beschikbaar t/m ${date}.`,
      forecastEnds: 'Verder vooruit is nog geen verwachting beschikbaar.',
      noForecast: 'Nog geen verwachting',
      noForecastShort: 'Geen data',
      outlookShort: 'Alleen trend',
      legendForecast: 'Dagverwachting',
      legendTrend: 'Alleen trend',
      pastNoData: 'Geen historie',
      now: 'Nu',
      max: 'Max',
      min: 'Min',
      rainChance: 'Kans op regen',
      rainAmount: 'Neerslag',
      sunChance: 'Kans op zon',
      wind: 'Wind',
      outlookTitle: (range) => `Vooruitzicht ${range}`,
      outlookNote: 'Trend van Buienradar, zonder dagcijfers.',
      errorTitle: 'Weer niet beschikbaar',
      errorBody: 'Buienradar is niet bereikbaar. Er worden geen voorbeeldgegevens getoond.',
      retry: 'Opnieuw proberen',
      selectDay: (date) => `Details tonen voor ${date}`,
      liveLabel: 'LIVE',
      station: 'Meetstation',
    },
  },
}
