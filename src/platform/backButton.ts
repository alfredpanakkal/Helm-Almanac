export interface NativeBackButtonContext {
  dialogOpen: boolean;
  activeElementTag?: string;
  closeDialog(): void;
  blurActiveElement(): void;
  goBack(): void;
}
/** Blur form controls, close dialogs, navigate WebView history, then minimize at root. */
export function handleNativeBack(canGoBack: boolean, context: NativeBackButtonContext): boolean {
  const tag = context.activeElementTag?.toLowerCase();
  if (tag && ['input', 'textarea', 'select'].includes(tag)) {
    context.blurActiveElement();
    return true;
  }
  if (context.dialogOpen) {
    context.closeDialog();
    return true;
  }
  if (canGoBack) {
    context.goBack();
    return true;
  }
  return false;
}
