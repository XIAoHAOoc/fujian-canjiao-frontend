// 文档查看
import { DocumentEditor } from '@onlyoffice/document-editor-react';
import { DocumentEditorProps } from './DocumentEditorProps';

const OnlyfficeViewer = ({ id = 'docxEditor', documentServerUrl, config }: DocumentEditorProps) => {
  return (
    <DocumentEditor
      id={id}
      documentServerUrl={documentServerUrl}
      config={{
        document: {
          permissions: {
            download: false,
            chat: false,
            comment: false,
            edit: false,
            print: false
          },

          ...config.document
        },

        editorConfig: {
          lang: 'zh',
          mode: 'view',
          customization: {
            anonymous: { request: false },
            uiTheme: 'theme-light',
            zoom: -2,
            comments: false,
            compactHeader: false,
            compactToolbar: false,
            compatibleFeatures: false,
            help: false,
            plugins: false,
            hideRightMenu: true,
            hideRulers: true
          },
          ...(config.editorConfig || {})
        }
      }}
    />
  );
};

export default OnlyfficeViewer;
