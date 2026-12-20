/**
 * word-memo.js
 * オーバーレイ形式の単語メモ機能（自己完結型モジュール）
 *
 * 使い方（index.html側）:
 *   <script src="word-memo.js"></script> で読み込み後、
 *   WordMemo.init({ storageKey: "quiz_word_memos_v1" });
 *   を呼び出すだけで右下ボタンとオーバーレイが利用可能になります。
 * さらに下記の実装によりリアルタイムでの件数変動が可能です。
 * const CONFIG = {
            memoStorageKey: "quiz_word_memos_v1"
        };
        window.onload = function () {

            // ★ 外部モジュール（word-memo.js）の初期化関数を呼び出す
            WordMemo.init({
                storageKey: CONFIG.memoStorageKey,
                buttonLabel: "単語メモ",
                title: "単語メモ",
                themeColor: "#2563eb",
                onChange: function (memos) {
                    // メモ件数が変化したらホーム画面のカウントも自動同期
                    const homeMemoEl = document.getElementById("home-memo-count");
                    if (homeMemoEl) {
                        homeMemoEl.innerText = `${memos.length}件`;
                    }
                }
            });

            updateHomeStatus();
        };
        function updateHomeStatus() {
            const memoEl = document.getElementById("home-memo-count");
            if (memoEl && window.WordMemo) {
                memoEl.innerText = WordMemo.getAll().length + "件";
            }
        };
 */
(function (global) {
    "use strict";

    const DEFAULT_OPTIONS = {
        storageKey: "quiz_word_memos_v1",
        buttonLabel: "単語メモ",
        title: "単語メモ",
        themeColor: "#2563eb",
        onChange: null // メモ増減時に呼び出すコールバック関数（任意）
    };

    let settings = Object.assign({}, DEFAULT_OPTIONS);
    let isInitialized = false;
    let confirmClearPending = false;
    let elements = {};

    /* -----------------------------------------
       データ読み書き（localStorage）
       ----------------------------------------- */
    function loadMemos() {
        try {
            const raw = global.localStorage.getItem(settings.storageKey);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function saveMemos(memos) {
        try {
            global.localStorage.setItem(settings.storageKey, JSON.stringify(memos));
            return true;
        } catch (e) {
            showInlineMsg("保存に失敗しました（ストレージ設定を確認してください）", true);
            return false;
        }
    }

    function notifyChange() {
        const memos = loadMemos();
        updateBadge(memos.length);
        if (typeof settings.onChange === "function") {
            settings.onChange(memos);
        }
    }

    /* -----------------------------------------
       スタイルとDOMの自動注入（外部ファイル単体で完結）
       ----------------------------------------- */
    function injectStyles() {
        if (document.getElementById("word-memo-module-styles")) return;

        const style = document.createElement("style");
        style.id = "word-memo-module-styles";
        style.textContent = `
      .wm-fab {
        position: fixed;
        right: 20px;
        bottom: 20px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 18px;
        background: #1f2937;
        color: #ffffff;
        border: none;
        border-radius: 999px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
        z-index: 900;
        transition: transform 0.15s, background 0.15s, opacity 0.15s;
      }
      .wm-fab:hover {
        background: #111827;
        transform: translateY(-2px);
      }
      .wm-fab.wm-hidden {
        display: none;
      }
      .wm-fab.wm-pulse {
        transform: scale(1.07);
      }
      .wm-fab-badge {
        background: ${settings.themeColor};
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 999px;
        min-width: 22px;
        text-align: center;
      }
      .wm-overlay {
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(17, 24, 39, 0.45);
        justify-content: center;
        align-items: center;
        padding: 16px;
        z-index: 1000;
        font-family: inherit;
      }
      .wm-overlay.wm-open {
        display: flex;
      }
      .wm-panel {
        background: #ffffff;
        color: #1f2937;
        width: 100%;
        max-width: 460px;
        max-height: 85vh;
        border-radius: 12px;
        box-shadow: 0 16px 36px rgba(0, 0, 0, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .wm-header {
        padding: 16px 20px;
        border-bottom: 1px solid #e5e7eb;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .wm-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
      }
      .wm-close-btn {
        background: none;
        border: none;
        font-size: 22px;
        line-height: 1;
        color: #6b7280;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 6px;
      }
      .wm-close-btn:hover {
        background: #f3f4f6;
        color: #111827;
      }
      .wm-form {
        padding: 16px 20px;
        background: #f9fafb;
        border-bottom: 1px solid #e5e7eb;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .wm-form-row {
        display: flex;
        gap: 8px;
      }
      .wm-input {
        width: 100%;
        padding: 10px 12px;
        border: 1px solid #d1d5db;
        border-radius: 8px;
        font-size: 14px;
        font-family: inherit;
        color: #1f2937;
        background: #ffffff;
        box-sizing: border-box;
      }
      .wm-input:focus {
        outline: none;
        border-color: ${settings.themeColor};
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
      }
      .wm-add-btn {
        padding: 10px 18px;
        background: ${settings.themeColor};
        color: #ffffff;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      .wm-add-btn:hover {
        opacity: 0.92;
      }
      .wm-inline-msg {
        display: none;
        font-size: 12px;
        color: #059669;
        margin: 0;
      }
      .wm-inline-msg.wm-error {
        color: #dc2626;
      }
      .wm-list {
        padding: 14px 20px;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 160px;
      }
      .wm-empty {
        text-align: center;
        color: #6b7280;
        font-size: 13px;
        padding: 36px 12px;
        white-space: pre-line;
      }
      .wm-item {
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        padding: 12px 14px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        background: #ffffff;
      }
      .wm-item-body {
        flex: 1;
        min-width: 0;
      }
      .wm-word {
        font-size: 15px;
        font-weight: 700;
        color: #1f2937;
        word-break: break-word;
      }
      .wm-meaning {
        font-size: 13px;
        color: #6b7280;
        margin-top: 4px;
        word-break: break-word;
        white-space: pre-wrap;
      }
      .wm-del-btn {
        background: none;
        border: none;
        color: #9ca3af;
        font-size: 12px;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 6px;
        flex-shrink: 0;
      }
      .wm-del-btn:hover {
        background: #fef2f2;
        color: #dc2626;
      }
      .wm-footer {
        padding: 12px 20px;
        border-top: 1px solid #e5e7eb;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        background: #ffffff;
      }
      .wm-footer-btn {
        background: none;
        border: 1px solid #e5e7eb;
        color: #4b5563;
        font-size: 12px;
        font-weight: 600;
        padding: 6px 12px;
        border-radius: 6px;
        cursor: pointer;
      }
      .wm-footer-btn:hover:not(:disabled) {
        background: #f3f4f6;
        color: #111827;
      }
      .wm-footer-btn.wm-danger:hover:not(:disabled) {
        background: #fef2f2;
        border-color: #fecaca;
        color: #dc2626;
      }
      .wm-footer-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }
      @media (max-width: 480px) {
        .wm-fab {
          right: 14px;
          bottom: 14px;
          padding: 10px 14px;
          font-size: 13px;
        }
      }
    `;
        document.head.appendChild(style);
    }

    function injectDOM() {
        if (document.getElementById("wm-overlay-root")) return;

        // 1. 右下のフローティングボタン
        const fab = document.createElement("button");
        fab.type = "button";
        fab.id = "wm-fab-btn";
        fab.className = "wm-fab";
        fab.setAttribute("aria-label", settings.buttonLabel + "を開く");
        fab.innerHTML = `<span>${escapeHtml(settings.buttonLabel)}</span><span id="wm-fab-badge" class="wm-fab-badge">0</span>`;
        fab.addEventListener("click", open);

        // 2. オーバーレイ本体
        const overlay = document.createElement("div");
        overlay.id = "wm-overlay-root";
        overlay.className = "wm-overlay";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.innerHTML = `
      <div class="wm-panel">
        <div class="wm-header">
          <h3 class="wm-title">${escapeHtml(settings.title)}</h3>
          <button type="button" id="wm-close-btn" class="wm-close-btn" aria-label="閉じる">&times;</button>
        </div>
        <form id="wm-form" class="wm-form">
          <div class="wm-form-row">
            <input type="text" id="wm-word-input" class="wm-input" placeholder="覚えておきたい単語・用語（必須）" autocomplete="off">
            <button type="submit" class="wm-add-btn">追加</button>
          </div>
          <input type="text" id="wm-meaning-input" class="wm-input" placeholder="意味や補足メモ（任意）" autocomplete="off">
          <p id="wm-inline-msg" class="wm-inline-msg"></p>
        </form>
        <div id="wm-list" class="wm-list"></div>
        <div class="wm-footer">
          <button type="button" id="wm-copy-btn" class="wm-footer-btn">一覧をコピー</button>
          <button type="button" id="wm-clear-btn" class="wm-footer-btn wm-danger">すべて削除</button>
        </div>
      </div>
    `;

        document.body.appendChild(fab);
        document.body.appendChild(overlay);

        // 要素参照を保持
        elements = {
            fab: fab,
            badge: document.getElementById("wm-fab-badge"),
            overlay: overlay,
            closeBtn: document.getElementById("wm-close-btn"),
            form: document.getElementById("wm-form"),
            wordInput: document.getElementById("wm-word-input"),
            meaningInput: document.getElementById("wm-meaning-input"),
            inlineMsg: document.getElementById("wm-inline-msg"),
            list: document.getElementById("wm-list"),
            copyBtn: document.getElementById("wm-copy-btn"),
            clearBtn: document.getElementById("wm-clear-btn")
        };

        // イベント登録
        elements.closeBtn.addEventListener("click", close);
        elements.overlay.addEventListener("click", function (e) {
            if (e.target === elements.overlay) close();
        });
        elements.form.addEventListener("submit", handleFormSubmit);
        elements.copyBtn.addEventListener("click", copyAll);
        elements.clearBtn.addEventListener("click", handleClearClick);
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && elements.overlay.classList.contains("wm-open")) {
                close();
            }
        });
    }

    /* -----------------------------------------
       UI更新・内部処理
       ----------------------------------------- */
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function updateBadge(count) {
        if (elements.badge) {
            elements.badge.innerText = count;
        }
    }

    function showInlineMsg(text, isError) {
        if (!elements.inlineMsg) return;
        elements.inlineMsg.innerText = text;
        elements.inlineMsg.classList.toggle("wm-error", Boolean(isError));
        elements.inlineMsg.style.display = "block";
    }

    function hideInlineMsg() {
        if (elements.inlineMsg) {
            elements.inlineMsg.style.display = "none";
        }
    }

    function resetClearBtnState() {
        confirmClearPending = false;
        if (elements.clearBtn) {
            elements.clearBtn.innerText = "すべて削除";
        }
    }

    function renderList() {
        if (!elements.list) return;
        const memos = loadMemos();

        elements.copyBtn.disabled = memos.length === 0;
        elements.clearBtn.disabled = memos.length === 0;
        elements.list.innerHTML = "";

        if (memos.length === 0) {
            const empty = document.createElement("div");
            empty.className = "wm-empty";
            empty.innerText = "まだメモがありません。\n問題を解きながら気になった単語を追加してみましょう。";
            elements.list.appendChild(empty);
            return;
        }

        memos.forEach(function (item) {
            const card = document.createElement("div");
            card.className = "wm-item";

            const body = document.createElement("div");
            body.className = "wm-item-body";

            const wordEl = document.createElement("div");
            wordEl.className = "wm-word";
            wordEl.innerText = item.word;
            body.appendChild(wordEl);

            if (item.meaning) {
                const meaningEl = document.createElement("div");
                meaningEl.className = "wm-meaning";
                meaningEl.innerText = item.meaning;
                body.appendChild(meaningEl);
            }

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "wm-del-btn";
            delBtn.innerText = "削除";
            delBtn.addEventListener("click", function () {
                removeById(item.id);
            });

            card.appendChild(body);
            card.appendChild(delBtn);
            elements.list.appendChild(card);
        });
    }

    function handleFormSubmit(event) {
        event.preventDefault();
        const word = elements.wordInput.value.trim();
        const meaning = elements.meaningInput.value.trim();

        if (!word) {
            showInlineMsg("単語・用語を入力してください。", true);
            elements.wordInput.focus();
            return;
        }

        add(word, meaning);
        elements.wordInput.value = "";
        elements.meaningInput.value = "";
        showInlineMsg("「" + word + "」をメモしました", false);
        elements.wordInput.focus();
    }

    function removeById(id) {
        const updated = loadMemos().filter(function (item) {
            return item.id !== id;
        });
        saveMemos(updated);
        renderList();
        notifyChange();
    }

    function copyAll() {
        const memos = loadMemos();
        if (memos.length === 0) return;

        const text = memos
            .map(function (m) {
                return m.meaning ? m.word + " : " + m.meaning : m.word;
            })
            .join("\n");

        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();

        try {
            document.execCommand("copy");
            showInlineMsg("単語メモをクリップボードにコピーしました", false);
        } catch (e) {
            showInlineMsg("コピーに失敗しました", true);
        } finally {
            document.body.removeChild(textarea);
        }
    }

    function handleClearClick() {
        const memos = loadMemos();
        if (memos.length === 0) return;

        if (!confirmClearPending) {
            confirmClearPending = true;
            elements.clearBtn.innerText = "本当に削除する";
            showInlineMsg("もう一度押すとすべてのメモを削除します", true);
            return;
        }

        clear();
        hideInlineMsg();
    }

    /* -----------------------------------------
       公開API関数（問題集側から呼び出し可能）
       ----------------------------------------- */
    function init(userOptions) {
        settings = Object.assign({}, DEFAULT_OPTIONS, userOptions || {});
        if (!isInitialized) {
            injectStyles();
            injectDOM();
            isInitialized = true;
        }
        notifyChange();
    }

    function open() {
        if (!isInitialized) init();
        resetClearBtnState();
        hideInlineMsg();
        renderList();
        elements.overlay.classList.add("wm-open");
        setTimeout(function () {
            if (elements.wordInput) elements.wordInput.focus();
        }, 40);
    }

    function close() {
        if (!elements.overlay) return;
        elements.overlay.classList.remove("wm-open");
        resetClearBtnState();
    }

    function add(word, meaning) {
        if (!isInitialized) init();
        const trimmedWord = String(word || "").trim();
        const trimmedMeaning = String(meaning || "").trim();
        if (!trimmedWord) return false;

        const memos = loadMemos();
        memos.unshift({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            word: trimmedWord,
            meaning: trimmedMeaning
        });

        if (!saveMemos(memos)) return false;

        resetClearBtnState();
        renderList();
        notifyChange();

        // 追加されたことが視覚的に分かるようFABを軽く反応させる
        if (elements.fab) {
            elements.fab.classList.add("wm-pulse");
            setTimeout(function () {
                elements.fab.classList.remove("wm-pulse");
            }, 220);
        }
        return true;
    }

    function getAll() {
        return loadMemos();
    }

    function clear() {
        try {
            global.localStorage.removeItem(settings.storageKey);
        } catch (e) {
            // ストレージ制限環境でも安全に継続
        }
        resetClearBtnState();
        renderList();
        notifyChange();
    }

    function setButtonVisible(visible) {
        if (elements.fab) {
            elements.fab.classList.toggle("wm-hidden", !visible);
        }
    }

    // グローバル空間へ WordMemo オブジェクトを公開
    global.WordMemo = {
        init: init,
        open: open,
        close: close,
        add: add,
        getAll: getAll,
        clear: clear,
        setButtonVisible: setButtonVisible
    };
})(window);
