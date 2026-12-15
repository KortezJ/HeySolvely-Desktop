import React from 'react';

interface IconProps {
  size?: number;
  color?: string;
}

/** Standard pixel size for overlay top bar, ⋯ menu, and input toolbar icons. */
export const OVERLAY_UI_ICON_SIZE = 16;

/** Settings gear in the overlay header — slightly larger for visibility. */
export const OVERLAY_SETTINGS_ICON_SIZE = 18;

export const OVERLAY_MENU_ICON_COLOR = 'rgba(255, 255, 255, 0.7)';

/** Row icon slot in the ⋯ menu — fixed box so mixed viewBoxes align. */
export const MenuRowIcon: React.FC<{ Icon: React.FC<IconProps> }> = ({ Icon }) => (
  <span
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: OVERLAY_UI_ICON_SIZE,
      height: OVERLAY_UI_ICON_SIZE,
      flexShrink: 0,
    }}
  >
    <Icon size={OVERLAY_UI_ICON_SIZE} color={OVERLAY_MENU_ICON_COLOR} />
  </span>
);

/** Stroke weight for 20×20 artwork to match 18×18 Nucleo icons at UI size. */
const STROKE_UI_20 = 1.5;

// ─── Nucleo UI Line Icons (set_id=8, 18×18 viewBox, stroke-based) ─────────

export const ClockIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <circle cx="9" cy="9" r="7.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M9,4.25v4.75l3.25,1.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const XIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M14 4L4 14" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M4 4L14 14" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const MicIcon: React.FC<IconProps> = ({ size = 18, color = '#F7F7F7' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill={color} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <path d="M9,12c2.206,0,4-1.794,4-4v-3c0-2.206-1.794-4-4-4s-4,1.794-4,4v3c0,2.206,1.794,4,4,4Z" />
    <path d="M15.25,7.25c-.414,0-.75,.336-.75,.75,0,3.033-2.467,5.5-5.5,5.5s-5.5-2.467-5.5-5.5c0-.414-.336-.75-.75-.75s-.75,.336-.75,.75c0,3.606,2.742,6.583,6.25,6.958v1.292c0,.414,.336,.75,.75,.75s.75-.336,.75-.75v-1.292c3.508-.376,6.25-3.352,6.25-6.958,0-.414-.336-.75-.75-.75Z" />
  </svg>
);

export const CopyIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
    <title>clipboard</title>
    <g>
      <rect x="4" y="4" width="12" height="13" rx="3" ry="3" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <rect x="8" y="3" width="4" height="2" rx=".25" ry=".25" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </g>
  </svg>
);

export const CommandIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M15.25 4.75H2.75C1.64543 4.75 0.75 5.64543 0.75 6.75V11.25C0.75 12.3546 1.64543 13.25 2.75 13.25H15.25C16.3546 13.25 17.25 12.3546 17.25 11.25V6.75C17.25 5.64543 16.3546 4.75 15.25 4.75Z" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M11.75 10.25H6.25" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M4 7H3.5C3.22386 7 3 7.22386 3 7.5V8C3 8.27614 3.22386 8.5 3.5 8.5H4C4.27614 8.5 4.5 8.27614 4.5 8V7.5C4.5 7.22386 4.27614 7 4 7Z" fill={color} />
      <path d="M4 9.5H3.5C3.22386 9.5 3 9.72386 3 10V10.5C3 10.7761 3.22386 11 3.5 11H4C4.27614 11 4.5 10.7761 4.5 10.5V10C4.5 9.72386 4.27614 9.5 4 9.5Z" fill={color} />
      <path d="M6.5 7H6C5.72386 7 5.5 7.22386 5.5 7.5V8C5.5 8.27614 5.72386 8.5 6 8.5H6.5C6.77614 8.5 7 8.27614 7 8V7.5C7 7.22386 6.77614 7 6.5 7Z" fill={color} />
      <path d="M9.25 7H8.75C8.47386 7 8.25 7.22386 8.25 7.5V8C8.25 8.27614 8.47386 8.5 8.75 8.5H9.25C9.52614 8.5 9.75 8.27614 9.75 8V7.5C9.75 7.22386 9.52614 7 9.25 7Z" fill={color} />
      <path d="M14.5 7H14C13.7239 7 13.5 7.22386 13.5 7.5V8C13.5 8.27614 13.7239 8.5 14 8.5H14.5C14.7761 8.5 15 8.27614 15 8V7.5C15 7.22386 14.7761 7 14.5 7Z" fill={color} />
      <path d="M14.5 9.5H14C13.7239 9.5 13.5 9.72386 13.5 10V10.5C13.5 10.7761 13.7239 11 14 11H14.5C14.7761 11 15 10.7761 15 10.5V10C15 9.72386 14.7761 9.5 14.5 9.5Z" fill={color} />
      <path d="M12 7H11.5C11.2239 7 11 7.22386 11 7.5V8C11 8.27614 11.2239 8.5 11.5 8.5H12C12.2761 8.5 12.5 8.27614 12.5 8V7.5C12.5 7.22386 12.2761 7 12 7Z" fill={color} />
    </g>
  </svg>
);

export const ChevronUpIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M2.75 11.5L9 5.25L15.25 11.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M15.25 6.5L9 12.75L2.75 6.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M11.5 14.25L5.25 9L11.5 3.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
    <title>arrow-left</title>
    <g fill={color}>
      <line x1="17" y1="10" x2="3" y2="10" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <polyline points="8 5 3 10 8 15" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </g>
  </svg>
);

export const ArrowRightIcon: React.FC<IconProps> = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M3 8H13M9.5 4.5L13 8L9.5 11.5" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9 3.25V14.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M3.25 9H14.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const MinusIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M3.25 9H14.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const SendIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g transform="translate(3 3)" fill={color}>
      <path
        d="m11.544.458c-.413-.414-1.016-.562-1.573-.381L1.078,2.935C.486,3.125.077,3.627.01,4.244c-.068.618.224,1.197.761,1.511l2.784,1.63,2.74-2.74c.293-.293.768-.293,1.061,0,.293.293.293.768,0,1.061l-2.736,2.736,1.626,2.789c.283.486.784.771,1.334.771.058,0,.116-.003.175-.01.618-.067,1.12-.476,1.311-1.068l2.858-8.894c.179-.557.033-1.159-.38-1.572Z"
        strokeWidth="0"
      />
    </g>
  </svg>
);

/** gear-4 */
export const SettingsIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="m17.447,8.605l-.673-.336c-.167-.653-.425-1.268-.761-1.834l.238-.715c.12-.359.026-.756-.242-1.023l-.707-.707c-.268-.269-.665-.363-1.023-.242l-.715.238c-.565-.336-1.181-.594-1.834-.761l-.336-.673c-.169-.339-.516-.553-.895-.553h-1c-.379,0-.725.214-.895.553l-.336.673c-.653.167-1.268.425-1.834.761l-.715-.238c-.359-.121-.755-.026-1.023.242l-.707.707c-.268.268-.361.664-.242,1.023l.238.715c-.336.565-.594,1.181-.761,1.834l-.673.336c-.339.169-.553.516-.553.895v1c0,.379.214.725.553.895l.673.336c.167.653.425,1.268.761,1.834l-.238.715c-.12.359-.026.756.242,1.023l.707.707c.19.191.446.293.707.293.106,0,.212-.017.316-.051l.715-.238c.565.336,1.181.594,1.834.761l.336.673c.169.339.516.553.895.553h1c.379,0,.725-.214.895-.553l.336-.673c.653-.167,1.268-.425,1.834-.761l.715.238c.104.035.21.051.316.051.261,0,.517-.103.707-.293l.707-.707c.268-.268.361-.664.242-1.023l-.238-.715c.336-.565.594-1.181.761-1.834l.673-.336c.339-.169.553-.516.553-.895v-1c0-.379-.214-.725-.553-.895Zm-7.447,6.395c-2.761,0-5-2.239-5-5s2.239-5,5-5,5,2.239,5,5-2.239,5-5,5Z"
      fill={color}
    />
  </svg>
);

/** caret-up-right-down-left — Move overlay */
export const MoveOverlayIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="5 11.75 3 10 5 8.25 5 11.75" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
    <polygon points="8.25 5 10 3 11.75 5 8.25 5" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
    <polygon points="15 8.25 17 10 15 11.75 15 8.25" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
    <polygon points="11.75 15 10 17 8.25 15 11.75 15" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
  </svg>
);

/** caret-expand-y — Scroll chat */
export const ScrollChatIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <polygon points="7.5 7 10 4 12.5 7 7.5 7" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
    <polygon points="7.5 13 10 16 12.5 13 7.5 13" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
  </svg>
);

/** signature — Answer only mode */
export const SignatureIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="m9,17c1.654-2.937,2.535-3.694,3.018-3.543.774.241.549,2.831,1.368,2.982.604.112,1.139-1.219,1.789-1.053.525.134.493,1.08,1.087,1.263.239.073.496,0,.737-.135"
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_UI_20}
    />
    <path
      d="m6,14l-1.5,3-1.5-3V4c0-.552.448-1,1-1h1c.552,0,1,.448,1,1v10Z"
      fill={color}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_UI_20}
    />
    <path
      d="m4,6h3.5c.828,0,1.5.672,1.5,1.5v3.5"
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_UI_20}
    />
  </svg>
);

/** button — Show/hide overlay */
export const ShowHideOverlayIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="m17,10v-3c0-1.657-1.343-3-3-3H6c-1.657,0-3,1.343-3,3v3c0,1.657,1.343,3,3,3"
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_UI_20}
    />
    <path
      d="m9.721,10.112l6.338,3.375c.406.216.317.821-.133.912l-2.956.598-1.295,2.723c-.197.415-.806.354-.917-.091l-1.742-6.966c-.103-.412.331-.751.705-.551Z"
      fill={color}
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_UI_20}
    />
  </svg>
);

/** eye-filled — Undetectability (normal state) */
export const EyeFilledIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g fill={color}>
      <path
        d="m17.511,8.196c-.877-1.562-3.365-5.196-7.511-5.196s-6.634,3.634-7.496,5.17c-.663,1.103-.668,2.525-.016,3.633.663,1.251,3.107,5.196,7.512,5.196,4.146,0,6.634-3.634,7.496-5.17.668-1.111.668-2.548.015-3.634Zm-7.511,4.804c-1.657,0-3-1.343-3-3s1.343-3,3-3,3,1.343,3,3-1.343,3-3,3Z"
        strokeWidth="0"
        fill={color}
      />
    </g>
  </svg>
);

/** eye-closed — Undetectability (stealth state) */
export const EyeClosedIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g fill={color}>
      <path
        d="M16.666,6.734c-.295-.29-.77-.285-1.061,.011-1.754,1.789-4.1,2.774-6.605,2.774s-4.851-.985-6.605-2.774c-.29-.295-.765-.3-1.061-.011-.296,.29-.301,.765-.011,1.061,.515,.525,1.074,.99,1.669,1.393l-.881,1.441c-.216,.353-.105,.815,.249,1.031,.122,.075,.257,.11,.391,.11,.252,0,.499-.127,.64-.359l.906-1.482c.678,.331,1.388,.588,2.124,.769l-.333,1.655c-.082,.406,.182,.802,.587,.883,.05,.01,.1,.015,.149,.015,.35,0,.663-.246,.734-.602l.339-1.685c.364,.037,.732,.057,1.103,.057s.739-.02,1.103-.057l.339,1.685c.072,.356,.385,.602,.734,.602,.049,0,.099-.005,.149-.015,.406-.082,.669-.477,.587-.883l-.333-1.655c.736-.181,1.446-.438,2.124-.769l.906,1.482c.141,.231,.388,.359,.64,.359,.134,0,.269-.036,.391-.11,.354-.216,.465-.678,.249-1.031l-.881-1.441c.594-.403,1.154-.867,1.669-1.393,.29-.295,.285-.771-.011-1.061Z"
        fill={color}
      />
    </g>
  </svg>
);

/** trash-filled — Clear chat */
export const TrashIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="8" y="3" width="4" height="2" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
    <path
      d="m4.299,8l.358,7.149c.079,1.599,1.396,2.851,2.996,2.851h4.695c1.601,0,2.917-1.252,2.996-2.851l.358-7.149H4.299Z"
      fill={color}
    />
    <line x1="17" y1="5" x2="3" y2="5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={STROKE_UI_20} />
  </svg>
);

export const ImageIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M3.762,14.989l6.074-6.075c.781-.781,2.047-.781,2.828,0l2.586,2.586" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <rect x="2.75" y="2.75" width="12.5" height="12.5" rx="2" ry="2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <circle cx="6.25" cy="7.25" r="1.25" fill={color} />
    </g>
  </svg>
);

export const CircleQuestionIcon: React.FC<IconProps> = ({ size = 20, color = '#F7F7F7' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      fill={color}
      d="m10,2C5.589,2,2,5.589,2,10s3.589,8,8,8,8-3.589,8-8S14.411,2,10,2Zm0,13.5c-.69,0-1.25-.56-1.25-1.25s.56-1.25,1.25-1.25,1.25.56,1.25,1.25-.56,1.25-1.25,1.25Zm1.668-5.121c-.466.331-.622.467-.686.805-.09.481-.51.816-.982.816-.061,0-.123-.005-.185-.017-.543-.102-.9-.625-.799-1.167.218-1.16.985-1.706,1.492-2.066.513-.365.634-.468.634-.913,0-.776-.641-.837-.837-.837-.988,0-1.227.657-1.305.873-.188.52-.763.788-1.282.598-.519-.189-.787-.763-.598-1.282.499-1.371,1.689-2.189,3.185-2.189,1.375,0,2.837.994,2.837,2.837,0,1.494-.888,2.125-1.475,2.542Z"
    />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
    <title>check-2</title>
    <g>
      <polyline points="6.5 10.5 8.75 13 13.5 7" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </g>
  </svg>
);

export const LightbulbIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9 0.75V1.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M14.834 3.16599L14.127 3.87299" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M17.25 9H16.25" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M3.16599 3.16599L3.87299 3.87299" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M0.75 9H1.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M13.75 8.99999C13.75 6.04069 11.0445 3.71348 7.972 4.35818C6.0998 4.75108 4.62103 6.31669 4.31453 8.20489C3.93513 10.5427 5.26681 12.6193 7.25001 13.407V15.25C7.25001 16.0784 7.92161 16.75 8.75001 16.75H9.25001C10.0784 16.75 10.75 16.0784 10.75 15.25V13.407C12.505 12.71 13.75 11.004 13.75 8.99999Z" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M6.897 13.25H11.103" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

export const ListIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <circle cx="3.75" cy="5.25" r="2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <circle cx="3.75" cy="12.75" r="2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="8.75" y1="5.25" x2="16.25" y2="5.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="8.75" y1="12.75" x2="16.25" y2="12.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9 16V12.75" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M3.145 5.95L8.395 1.96C8.753 1.688 9.248 1.688 9.605 1.96L14.855 5.95C15.104 6.139 15.25 6.434 15.25 6.746V14.25C15.25 15.355 14.355 16.25 13.25 16.25H4.75C3.645 16.25 2.75 15.355 2.75 14.25V6.746C2.75 6.433 2.896 6.139 3.145 5.95Z" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  </svg>
);

// ─── Additional icons (stroke-style, consistent with Nucleo UI) ────────────

export const MenuIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2.25 4.5h13.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M2.25 9h13.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M2.25 13.5h13.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const DotsIcon: React.FC<IconProps> = ({ size = OVERLAY_UI_ICON_SIZE, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="9" cy="9" r="1.125" fill={color} />
    <circle cx="13.5" cy="9" r="1.125" fill={color} />
    <circle cx="4.5" cy="9" r="1.125" fill={color} />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="3" width="3.5" height="12" rx="1" fill={color} />
    <rect x="10.5" y="3" width="3.5" height="12" rx="1" fill={color} />
  </svg>
);

export const StopIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3.5" y="3.5" width="11" height="11" rx="2" fill={color} />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5 3.5v11l10-5.5L5 3.5z" fill={color} />
  </svg>
);

export const IncognitoIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4.5 7.5C4.5 5.015 6.515 3 9 3s4.5 2.015 4.5 4.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M2.25 9h13.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="5.25" cy="12.75" r="2.25" stroke={color} strokeWidth="1.5" />
    <circle cx="12.75" cy="12.75" r="2.25" stroke={color} strokeWidth="1.5" />
    <path d="M7.5 12.75h3" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const HelpCircleIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="9" cy="9" r="7.5" stroke={color} strokeWidth="1.5" />
    <path d="M7 6.75a2 2 0 0 1 3.937.5c0 1-1.5 1.5-1.5 1.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="9" cy="12.5" r="0.75" fill={color} />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <circle cx="7.75" cy="7.75" r="5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="11.25" y1="11.25" x2="15.25" y2="15.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const UserIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M15.25,16.25c0-2.485-2.015-4.5-4.5-4.5h-3.5c-2.485,0-4.5,2.015-4.5,4.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <circle cx="9" cy="5.25" r="3.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const CreditCardIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <rect x="1.75" y="4.25" width="14.5" height="9.5" rx="1.5" ry="1.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="1.75" y1="7.75" x2="16.25" y2="7.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="4.75" y1="10.75" x2="6.75" y2="10.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const KeyboardIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <title>keyboard</title>
    <g fill={color}>
      <path d="M15.25,4H2.75c-1.517,0-2.75,1.233-2.75,2.75v4.5c0,1.517,1.233,2.75,2.75,2.75H15.25c1.517,0,2.75-1.233,2.75-2.75V6.75c0-1.517-1.233-2.75-2.75-2.75Zm-7,3.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5Zm-2.75,0c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5Zm-1,3c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5Zm0-2.5c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5Zm7.25,3H6.25c-.414,0-.75-.336-.75-.75s.336-.75,.75-.75h5.5c.414,0,.75,.336,.75,.75s-.336,.75-.75,.75Zm.75-3c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5Zm2.5,2.5c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5Zm0-2.5c0,.276-.224,.5-.5,.5h-.5c-.276,0-.5-.224-.5-.5v-.5c0-.276,.224-.5,.5-.5h.5c.276,0,.5,.224,.5,.5v.5Z" />
    </g>
  </svg>
);

export const ScaleIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9,1.75v13" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M1.75,15.25h14.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M2.75,6.75l2.25-3.5,2.25,3.5H2.75Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M10.75,6.75l2.25-3.5,2.25,3.5H10.75Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const BookIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M14.25,2.75H5.75c-1.105,0-2,.895-2,2v8.5c0,1.105,.895,2,2,2h8.5V2.75Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="7.25" y1="5.75" x2="11.25" y2="5.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="7.25" y1="8.75" x2="11.25" y2="8.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const BugIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <circle cx="9" cy="9.75" r="4.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M9,5.25V4.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M6.5,4.75l-1-1" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M11.5,4.75l1-1" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M4.5,8.75h-1" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M13.5,8.75h1" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const ZapIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M10.75,1.75l-7,8.5h5.5l-1.5,6,7-8.5h-5.5l1.5-6Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const MessageCircleIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9,15.25c-3.452,0-6.25-2.798-6.25-6.25S5.548,2.75,9,2.75s6.25,2.798,6.25,6.25c0,1.524-.544,2.92-1.45,4l1.2,2.25-3.5-.75c-.752,.474-1.644,.75-2.5,.75Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M9,1.75L2.75,3.75v5.5c0,4.25,6.25,6.75,6.25,6.75s6.25-2.5,6.25-6.75v-5.5l-6.25-2Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M10.25,2.75h5v5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="15.25" y1="2.75" x2="8.75" y2="9.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M7.75,4.75H3.75c-1.105,0-2,.895-2,2v7.5c0,1.105,.895,2,2,2h7.5c1.105,0,2-.895,2-2v-4" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M3.75,9.25l3.5,3.5,7.5-7.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const MailIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <rect x="1.75" y="3.75" width="14.5" height="10.5" rx="1.5" ry="1.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M1.75,4.75l7.25,5.5,7.25-5.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const GraduationCapIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M1.75,7.25l7.25-3.5,7.25,3.5-7.25,3.5-7.25-3.5Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M4.25,8.5v4c0,1,2.127,1.75,4.75,1.75s4.75-.75,4.75-1.75v-4" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="16.25" y1="7.25" x2="16.25" y2="11.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const VideoIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <rect x="1.75" y="4.75" width="9.5" height="8.5" rx="1.5" ry="1.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M11.25,7.75l5-3v8.5l-5-3" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const BriefcaseIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <rect x="1.75" y="5.75" width="14.5" height="9.5" rx="1.5" ry="1.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M6.25,5.75V3.75c0-.552,.448-1,1-1h3.5c.552,0,1,.448,1,1v2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="1.75" y1="8.75" x2="16.25" y2="8.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M6.5,2.75l6.25,6.25-6.25,6.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const BoltIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M10.75,1.75l-7,8.5h5.5l-1.5,6,7-8.5h-5.5l1.5-6Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const MicOffIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M8.25,1.75c1.4,0,2.6,0.9,3,2.2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M11.75,8.3c-0.2,1.6-1.5,2.9-3.2,3.3" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M15.25,8c0,3.5-2.8,6.3-6.3,6.3h0c-1.3,0-2.4-0.4-3.4-1.1" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="9" y1="14.3" x2="9" y2="16.3" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="2.25" y1="2.25" x2="15.75" y2="15.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const VideoOffIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M1.75,6c0-0.7,0.4-1.2,1-1.4" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M9,4.8c1.2,0,2.2,1,2.2,2.2v4.8" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M11.2,7.7l5-3v8.5l-2.4-1.4" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="2.25" y1="2.25" x2="15.75" y2="15.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const EyeIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M1.75,9c0,0,3-5.25,7.25-5.25s7.25,5.25,7.25,5.25-3,5.25-7.25,5.25S1.75,9,1.75,9Z" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <circle cx="9" cy="9" r="2.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const Calendar: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <rect x="2.75" y="4.25" width="12.5" height="11.5" rx="1.5" ry="1.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="2.75" y1="7.75" x2="15.25" y2="7.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="5.75" y1="2.75" x2="5.75" y2="4.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="12.25" y1="2.75" x2="12.25" y2="4.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);
export const LogOutIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M6.25,15.25H2.75c-.552,0-1-.448-1-1V3.75c0-.552,.448-1,1-1h3.5" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M9.75,12.75l3.5-3.75-3.5-3.75" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="13.25" y1="9" x2="5.25" y2="9" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export const PowerIcon: React.FC<IconProps> = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <g className="nc-icon-wrapper">
      <path d="M13.25,4.75c1.4,1.4,2.2,3.3,2.2,5.2,0,4.1-3.4,7.5-7.5,7.5s-7.5-3.4-7.5-7.5c0-1.9,.8-3.8,2.2-5.2" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="9" y1="1.75" x2="9" y2="8.25" fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </g>
  </svg>
);

export type BoltIconProps = React.SVGProps<SVGSVGElement> & {
  secondaryfill?: string;
  strokewidth?: number;
  title?: string;
  size?: number;
  color?: string;
};

export function BoltFilled({ title = 'badge 13', size = 18, color = '#F7F7F7', ...props }: BoltIconProps) {
  return (
    <svg height={size} width={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" {...props}>
      <title>{title}</title>
      <g fill={color}>
        <polygon
          fill={color}
          points="11 3 9 9 16 9 9 17 11 11 4 11 11 3"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}


