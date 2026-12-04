const pl = {
  translation: {
    camera: {
      tip: 'Oczekiwanie na autoryzację...',
      denied: 'Brak uprawnień',
      authorize:
        'Zdalny pulpit wymaga uprawnienia dostępu do kamery. Zezwól na dostęp do kamery w ustawieniach.',
      failed: 'Nie udało połączyć się z kamerą. Spróbuj ponownie.'
    },
    modal: {
      title: 'Wybierz urządzenie USB',
      selectVideo: 'Wybierz urządzenie wejścia wideo',
      selectSerial: 'Wybierz urządzenie portu szeregowego',
      preview: 'Tylko podgląd',
      previewHint:
        'Podgląd obrazu bez połączenia z portem szeregowym. Klawiatura i mysz będą niedostępne.',
      disconnectSerial: 'Odłącz port szeregowy'
    },
    menu: {
      serial: 'Port szeregowy',
      keyboard: 'Klawiatura',
      mouse: 'Mysz'
    },
    video: {
      resolution: 'Rozdzielczość',
      customResolution: 'Niestandardowa',
      capture: 'Bez kompresji (eksp.)',
      captureFailed: 'Przechwytywanie bez kompresji nie powiodło się',
      captureDevice: 'Urządzenie przechwytujące',
      sharpness: 'Ostrość',
      device: 'Urządzenie',
      custom: {
        title: 'Niestandardowa rozdzielczość',
        width: 'Szerokość',
        height: 'Wysokość',
        confirm: 'Ok',
        cancel: 'Anuluj'
      }
    },
    keyboard: {
      paste: 'Wklej',
      virtualKeyboard: 'Klawiatura',
      shortcut: {
        ctrlAltDel: 'Ctrl + Alt + Delete',
        ctrlD: 'Ctrl + D',
        winTab: 'Win + Tab'
      }
    },
    mouse: {
      cursor: {
        title: 'Kursor',
        pointer: 'Wskaźnik',
        grab: 'Chwyć',
        cell: 'Zaznacz',
        hide: 'Ukryj'
      },
      mode: 'Tryb myszy',
      absolute: 'Tryb absolutny',
      relative: 'Tryb względny',
      direction: 'Kierunek kółka przewijania',
      scrollUp: 'Przewijanie w górę',
      scrollDown: 'Przewijanie w dół',
      speed: 'Szybkość kółka',
      fast: 'Szybko',
      slow: 'Powoli',
      requestPointer:
        'Użycie trybu względnego. Proszę kliknij na pulpicie aby aktywować wskaźnik myszy.'
    },
    settings: {
      title: 'Ustawienia',
      appearance: {
        title: 'Wygląd',
        language: 'Język',
        menu: 'Menu',
        menuTips: 'Rozwiń menu przy starcie'
      },
      update: {
        title: 'Sprawdź dostępność aktualizacji',
        latest: 'Używana wersja jest najnowsza.',
        outdated: 'Aktualizacja jest dostępna. Czy chcesz teraz wykonać aktualizację?',
        downloading: 'Pobieranie...',
        installing: 'Instalacja...',
        failed: 'Aktualizacja nieudana. Spróbuj ponownie.',
        confirm: 'Potwierdź',
        cancel: 'Anuluj'
      },
      about: {
        title: 'O aplikacji',
        version: 'Wersja',
        community: 'Społeczność'
      },
      language: 'Język',
      document: 'Dokumentacja',
      download: 'Pobieranie'
    },
    serial: {
      notSupported:
        'Przeglądarka nie obsługuje portu szeregowego. Proszę użyć przeglądarki Chrome (desktop) aby włączyć obsługę myszy i klawiatury.',
      notConnected: 'Port szeregowy nie jest połączony. Kliknij, aby połączyć.',
      failed: 'Nie udało połączyć się z portem szeregowym. Spróbuj ponownie.'
    }
  }
}

export default pl
