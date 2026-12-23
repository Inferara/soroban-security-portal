(function (window) {
    window['env'] = window['env'] || {};
  
    // Environment variables
    window['env'] = {
        API_URL: '$APIURL',
        CLIENT_ID: 'SorobanSecurityPortal',
        BASE_PATH: '',
        GA_ID: '$GA_ID',
        DEVTOOLS_API_URL: '$DEVTOOLS_API_URL',
        IDE_URL: '$IDE_URL'
    };
  })(this);
