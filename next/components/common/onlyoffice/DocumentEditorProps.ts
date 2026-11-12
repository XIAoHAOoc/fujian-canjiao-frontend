interface IConfig {
  documentType?: string;
  height?: string;
  token?: string;
  type?: string;
  width?: string;
  document: {
    fileType: string;
    key?: string;
    title: string;
    url: string;
    info?: {
      author?: string;
      created?: string;
      favorite?: boolean;
      folder?: string;
      owner?: string;
      sharingSettings?: any[];
    };
    permissions?: {
      changeHistory?: boolean;
      chat?: boolean;
      comment?: boolean;
      commentGroups?: any;
      deleteCommentAuthorOnly?: boolean;
      download?: boolean;
      edit?: boolean;
      editCommentAuthorOnly?: boolean;
      fillForms?: boolean;
      modifyContentControl?: boolean;
      modifyFilter?: boolean;
      print?: boolean;
      protect?: boolean;
      rename?: boolean;
      review?: boolean;
      reviewGroups?: string[];
      userInfoGroups?: string[];
    };
  };
  editorConfig?: {
    actionLink?: any;
    callbackUrl?: string;
    coEditing?: any;
    createUrl?: string;
    lang?: string;
    location?: string;
    mode?: string;
    recent?: any[];
    region?: string;
    templates?: any[];
    user?: {
      firstname?: string;
      group?: string;
      id?: string;
      lastname?: string;
      name?: string;
    };
    customization?: {
      anonymous?: {
        request?: boolean;
        label?: string;
      };
      autosave?: boolean;
      chat?: boolean;
      commentAuthorOnly?: boolean;
      comments?: boolean;
      compactHeader?: boolean;
      compactToolbar?: boolean;
      compatibleFeatures?: boolean;
      customer?: {
        address?: string;
        info?: string;
        logo?: string;
        logoDark?: string;
        mail?: string;
        name?: string;
        phone?: string;
        www?: string;
      };
      features?: any;
      feedback?: any;
      forcesave?: boolean;
      goback?: any;
      help?: boolean;
      hideNotes?: boolean;
      hideRightMenu?: boolean;
      hideRulers?: boolean;
      integrationMode?: string;
      logo?: {
        image?: string;
        imageDark?: string;
        imageEmbedded?: string;
        url?: string;
      };
      macros?: boolean;
      macrosMode?: string;
      mentionShare?: boolean;
      plugins?: boolean;
      review?: {
        hideReviewDisplay?: boolean;
        hoverMode?: boolean;
        reviewDisplay?: string;
        showReviewChanges?: boolean;
        trackChanges?: boolean;
      };
      reviewDisplay?: string;
      showReviewChanges?: boolean;
      spellcheck?: boolean;
      toolbarHideFileName?: boolean;
      toolbarNoTabs?: boolean;
      trackChanges?: boolean;
      uiTheme?: string;
      unit?: string;
      zoom?: number;
    };
    embedded?: {
      embedUrl?: string;
      fullscreenUrl?: string;
      saveUrl?: string;
      shareUrl?: string;
      toolbarDocked?: string;
    };
    plugins?: {
      autostart?: string[];
      pluginsData?: string[];
      url?: string;
    };
  };
  events?: {
    onAppReady?: (event: object) => void;
    onCollaborativeChanges?: (event: object) => void;
    onDocumentReady?: (event: object) => void;
    onDocumentStateChange?: (event: object) => void;
    onDownloadAs?: (event: object) => void;
    onError?: (event: object) => void;
    onInfo?: (event: object) => void;
    onMetaChange?: (event: object) => void;
    onMakeActionLink?: (event: object) => void;
    onOutdatedVersion?: (event: object) => void;
    onPluginsReady?: (event: object) => void;
    onRequestClose?: (event: object) => void;
    onRequestCompareFile?: (event: object) => void;
    onRequestCreateNew?: (event: object) => void;
    onRequestEditRights?: (event: object) => void;
    onRequestHistory?: (event: object) => void;
    onRequestHistoryClose?: (event: object) => void;
    onRequestHistoryData?: (event: object) => void;
    onRequestInsertImage?: (event: object) => void;
    onRequestMailMergeRecipients?: (event: object) => void;
    onRequestRename?: (event: object) => void;
    onRequestRestore?: (event: object) => void;
    onRequestSaveAs?: (event: object) => void;
    onRequestSendNotify?: (event: object) => void;
    onRequestSharingSettings?: (event: object) => void;
    onRequestUsers?: (event: object) => void;
    onWarning?: (event: object) => void;
  };
}

declare global {
  interface Window {
    DocsAPI?: any;
    DocEditor?: any;
  }
}

export type DocumentEditorProps = {
  id?: string;
  documentServerUrl: string;
  config: IConfig;
  document_fileType?: string;
  document_title?: string;
  documentType?: string;
  editorConfig_lang?: string;
  height?: string;
  type?: string;
  width?: string;
  onLoadComponentError?: (errorCode: number, errorDescription: string) => void;
  events_onAppReady?: (event: object) => void;
  events_onDocumentStateChange?: (event: object) => void;
  events_onMetaChange?: (event: object) => void;
  events_onDocumentReady?: (event: object) => void;
  events_onInfo?: (event: object) => void;
  events_onWarning?: (event: object) => void;
  events_onError?: (event: object) => void;
  events_onRequestSharingSettings?: (event: object) => void;
  events_onRequestRename?: (event: object) => void;
  events_onMakeActionLink?: (event: object) => void;
  events_onRequestInsertImage?: (event: object) => void;
  events_onRequestSaveAs?: (event: object) => void;
  events_onRequestMailMergeRecipients?: (event: object) => void;
  events_onRequestCompareFile?: (event: object) => void;
  events_onRequestEditRights?: (event: object) => void;
  events_onRequestHistory?: (event: object) => void;
  events_onRequestHistoryClose?: (event: object) => void;
  events_onRequestHistoryData?: (event: object) => void;
  events_onRequestRestore?: (event: object) => void;
};
