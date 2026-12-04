const de = {
  translation: {
    camera: {
      tip: 'Warten auf Berechtigung...',
      denied: 'Berechtigung verweigert',
      authorize:
        'Der Remote-Desktop erfordert eine Kamerazulassung. Bitte autorisieren Sie die Kamera in den Browsereinstellungen.',
      failed: 'Kamera konnte nicht verbunden werden. Bitte versuche es erneut.'
    },
    modal: {
      title: 'USB-Gerät auswählen',
      selectVideo: 'Bitte wähle ein Video-Eingabegerät aus',
      selectSerial: 'Serielles Gerät auswählen',
      selectBaudRate: 'Bitte wählen Sie die Baudrate',
      preview: 'Nur Vorschau',
      previewHint:
        'Video ohne serielle Verbindung anzeigen. Tastatur und Maus sind nicht verfügbar.',
      disconnectSerial: 'Seriell trennen'
    },
    menu: {
      serial: 'Seriell',
      keyboard: 'Tastatur',
      mouse: 'Maus',
      serialPort: {
        device: 'Serielles Gerät',
        baudRate: 'Baudrate',
        noDeviceFound: 'Keine seriellen Geräte gefunden',
        clickToSelect: 'Klicken Sie, um seriellen Port auszuwählen'
      }
    },
    video: {
      resolution: 'Auflösung',
      scale: 'Skalierung',
      customResolution: 'Benutzerdefiniert',
      capture: 'Unkomprimiert (exp.)',
      captureFailed: 'Unkomprimierte Aufnahme fehlgeschlagen',
      captureDevice: 'Aufnahmegerät',
      sharpness: 'Schärfe',
      device: 'Gerät',
      custom: {
        title: 'Benutzerdefinierte Aufösung',
        width: 'Breite',
        height: 'Höhe',
        confirm: 'Ok',
        cancel: 'Abbrechen'
      }
    },
    keyboard: {
      paste: 'Einfügen',
      virtualKeyboard: 'Virtuelle Tastatur',
      shortcut: {
        title: 'Tastenkürzel',
        ctrlAltDel: 'Strg + Alt + Entfernen',
        ctrlD: 'Strg + D',
        winTab: 'Win + Tab'
      }
    },
    mouse: {
      cursor: {
        title: 'Mauszeiger',
        pointer: 'Zeiger',
        grab: 'Hand',
        cell: 'Kreuz',
        hide: 'Versteckt'
      },
      mode: 'Mausmodus',
      absolute: 'Absoluter Modus',
      relative: 'Relativer Mode',
      direction: 'Scrollrichtung',
      scrollUp: 'Hochscrollen',
      scrollDown: 'Runterscrollen',
      speed: 'Scrollgeschwindigkeit',
      fast: 'Schnell',
      slow: 'Langsam',
      requestPointer:
        'Benutze relativen Modus. Bitte auf den Desktop klicken, um den Mauszeiger anzuzeigen.'
    },
    settings: {
      title: 'Einstellungen',
      appearance: {
        title: 'Aussehen',
        language: 'Sprache',
        menu: 'Menüleiste',
        menuTips: 'Menüleiste beim Start öffnen'
      },
      update: {
        title: 'Überprüfe auf Updates',
        latest: 'Du hast bereits die neuste Version.',
        outdated: 'Ein Update ist verfügbar. Möchtest du jetzt updaten?',
        downloading: 'Wird heruntergeladen...',
        installing: 'Wird installiert...',
        failed: 'Update fehlgeschlagen. Bitte erneut versuchen.',
        confirm: 'Bestätigen',
        cancel: 'Abbrechen'
      },
      about: {
        title: 'Über',
        version: 'Version',
        community: 'Community'
      },
      reset: {
        title: 'Einstellungen zurücksetzen',
        description: 'Alle Anwendungseinstellungen auf Standardwerte zurücksetzen',
        warning: 'Warnung',
        warningDescription:
          'Diese Aktion kann nicht rückgängig gemacht werden. Alle benutzerdefinierten Einstellungen gehen verloren.',
        button: 'Alle Einstellungen zurücksetzen',
        confirmTitle: 'Zurücksetzen bestätigen',
        confirmMessage:
          'Sind Sie sicher, dass Sie alle Einstellungen zurücksetzen möchten? Diese Aktion kann nicht rückgängig gemacht werden.',
        confirm: 'Zurücksetzen',
        cancel: 'Abbrechen'
      },
      language: 'Sprache',
      document: 'Dokument',
      download: 'Download'
    },
    serial: {
      notSupported:
        'Seriell nicht unterstützt. Bitte benutze den Desktop Chrome Browser um Maus und Tastatur zu verwenden.',
      notConnected: 'Serielle Verbindung nicht hergestellt. Klicken zum Verbinden.',
      failed: 'Verbindung zu Seriell fehlgeschlagen. Bitte erneut versuchen'
    }
  }
}

export default de
