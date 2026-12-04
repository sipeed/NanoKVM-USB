const nl = {
  translation: {
    camera: {
      tip: 'Wachten op toestemming...',
      denied: 'Toestemming geweigerd',
      authorize:
        'De externe desktop vereist cameratoegang. Geef toestemming voor de camera in de browserinstellingen.',
      failed: 'Kan geen verbinding maken met de camera. Probeer het opnieuw.'
    },
    modal: {
      title: 'Selecteer USB-apparaat',
      selectVideo: 'Selecteer een video-invoerapparaat',
      selectSerial: 'Selecteer serieel apparaat',
      selectBaudRate: 'Selecteer baudrate',
      preview: 'Alleen voorbeeld',
      previewHint:
        'Video bekijken zonder seriële verbinding. Toetsenbord en muis zijn niet beschikbaar.',
      disconnectSerial: 'Seriële poort loskoppelen'
    },
    menu: {
      serial: 'Serieel',
      keyboard: 'Toetsenbord',
      mouse: 'Muis',
      serialPort: {
        device: 'Serieel apparaat',
        baudRate: 'Baudrate',
        noDeviceFound: 'Geen seriële apparaten gevonden',
        clickToSelect: 'Klik om seriële poort te selecteren'
      }
    },
    video: {
      resolution: 'Resolutie',
      scale: 'Schaal',
      customResolution: 'Aangepast',
      capture: 'Ongecomprimeerd (exp.)',
      captureFailed: 'Ongecomprimeerde opname mislukt',
      captureDevice: 'Opnameapparaat',
      sharpness: 'Scherpte',
      device: 'Apparaat',
      custom: {
        title: 'Aangepaste resolutie',
        width: 'Breedte',
        height: 'Hoogte',
        confirm: 'OK',
        cancel: 'Annuleren'
      }
    },
    keyboard: {
      paste: 'Plakken',
      virtualKeyboard: 'Virtueel toetsenbord',
      shortcut: {
        title: 'Sneltoetsen',
        ctrlAltDel: 'Ctrl + Alt + Delete',
        ctrlD: 'Ctrl + D',
        winTab: 'Win + Tab'
      }
    },
    mouse: {
      cursor: {
        title: 'Muiscursor',
        pointer: 'Aanwijzer',
        grab: 'Hand',
        cell: 'Kruis',
        hide: 'Verborgen'
      },
      mode: 'Muismodus',
      absolute: 'Absolute modus',
      relative: 'Relatieve modus',
      direction: 'Scrollrichting',
      scrollUp: 'Omhoog scrollen',
      scrollDown: 'Omlaag scrollen',
      requestPointer:
        'Gebruik relatieve modus. Klik op het bureaublad om de muisaanwijzer vast te leggen.'
    },
    settings: {
      title: 'Instellingen',
      appearance: {
        title: 'Uiterlijk',
        language: 'Taal',
        menu: 'Menubalk',
        menuTips: 'Menubalk openen bij opstarten'
      },
      update: {
        title: 'Controleren op updates',
        latest: 'Je hebt al de nieuwste versie.',
        outdated: 'Er is een update beschikbaar. Wil je nu updaten?',
        downloading: 'Downloaden...',
        installing: 'Installeren...',
        failed: 'Update mislukt. Probeer het opnieuw.',
        confirm: 'Bevestigen',
        cancel: 'Annuleren'
      },
      about: {
        title: 'Over',
        version: 'Versie',
        community: 'Community'
      },
      reset: {
        title: 'Instellingen resetten',
        description: 'Alle applicatie-instellingen resetten naar standaardwaarden',
        warning: 'Waarschuwing',
        warningDescription:
          'Deze actie kan niet ongedaan worden gemaakt. Alle aangepaste instellingen gaan verloren.',
        button: 'Alle instellingen resetten',
        confirmTitle: 'Reset bevestigen',
        confirmMessage:
          'Weet je zeker dat je alle instellingen wilt resetten? Deze actie kan niet ongedaan worden gemaakt.',
        confirm: 'Reset',
        cancel: 'Annuleren'
      },
      language: 'Taal',
      document: 'Document',
      download: 'Download'
    },
    serial: {
      notSupported:
        'Seriële poort wordt niet ondersteund. Gebruik de desktop Chrome-browser om muis en toetsenbord te gebruiken.',
      notConnected: 'Seriële poort niet verbonden. Klik om te verbinden.',
      failed: 'Verbinding met seriële poort mislukt. Probeer het opnieuw'
    }
  }
}

export default nl
