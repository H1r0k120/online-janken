// Firebaseの設定（ここにあなたのFirebase設定を入れてください）
const firebaseConfig = {
  apiKey: "AIzaSyCl-8SwwB4tv4itffMpqXNJpLqPxGbx23Y",
  authDomain: "online-janken-335bd.firebaseapp.com",
  databaseURL: "https://online-janken-335bd-default-rtdb.firebaseio.com",
  projectId: "online-janken-335bd",
  storageBucket: "online-janken-335bd.firebasestorage.app",
  messagingSenderId: "689641388732",
  appId: "1:689641388732:web:9a18ab1eda3512092ceeb9"
};

// Firebase初期化
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// ゲーム状態
let currentRoom = null;
let playerId = null;
let playerName = null;
let myScore = 0;
let opponentScore = 0;

// 画面要素
const screens = {
    lobby: document.getElementById('lobby'),
    waiting: document.getElementById('waiting'),
    game: document.getElementById('game')
};

// ボタン要素
const joinBtn = document.getElementById('joinBtn');
const cancelBtn = document.getElementById('cancelBtn');
const playAgainBtn = document.getElementById('playAgainBtn');
const leaveRoomBtn = document.getElementById('leaveRoomBtn');
const choiceBtns = document.querySelectorAll('.choice-btn');

// イベントリスナー
joinBtn.addEventListener('click', joinRoom);
cancelBtn.addEventListener('click', leaveRoom);
playAgainBtn.addEventListener('click', resetGame);
leaveRoomBtn.addEventListener('click', leaveRoom);

choiceBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        const choice = e.target.dataset.choice;
        makeChoice(choice);
    });
});

// ユニークIDを生成
function generatePlayerId() {
    return 'player_' + Math.random().toString(36).substr(2, 9);
}

// 画面切り替え
function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    screens[screenName].classList.add('active');
}

// ルームに参加
async function joinRoom() {
    const roomId = document.getElementById('roomId').value.trim();
    const name = document.getElementById('playerName').value.trim();

    if (!roomId || !name) {
        alert('ルームIDとプレイヤー名を入力してください');
        return;
    }

    playerId = generatePlayerId();
    playerName = name;
    currentRoom = roomId;

    const roomRef = database.ref('rooms/' + roomId);
    
    try {
        const snapshot = await roomRef.once('value');
        const roomData = snapshot.val();

        if (!roomData) {
            // 新しいルームを作成
            await roomRef.set({
                player1: {
                    id: playerId,
                    name: playerName,
                    choice: null,
                    score: 0
                },
                player2: null,
                status: 'waiting',
                round: 0
            });

            document.getElementById('currentRoomId').textContent = roomId;
            showScreen('waiting');
            
            // 2人目のプレイヤーを待つ
            roomRef.on('value', (snapshot) => {
                const data = snapshot.val();
                if (data && data.player2 && data.status === 'playing') {
                    startGame(data);
                }
            });

        } else if (!roomData.player2) {
            // 既存のルームに2人目として参加
            await roomRef.update({
                player2: {
                    id: playerId,
                    name: playerName,
                    choice: null,
                    score: 0
                },
                status: 'playing'
            });

            // 更新後のデータを取得してゲーム開始
            const updatedSnapshot = await roomRef.once('value');
            startGame(updatedSnapshot.val());

        } else {
            alert('このルームは既に満員です');
        }

    } catch (error) {
        console.error('ルーム参加エラー:', error);
        alert('ルームへの参加に失敗しました');
    }
}

// ゲーム開始
function startGame(roomData) {
    showScreen('game');
    
    const isPlayer1 = playerId === roomData.player1?.id;
    
    // 自分と相手の情報を正しく表示
    if (isPlayer1) {
        document.getElementById('player1Name').textContent = roomData.player1.name + ' (あなた)';
        document.getElementById('player2Name').textContent = roomData.player2?.name || '待機中...';
    } else {
        document.getElementById('player1Name').textContent = roomData.player2.name + ' (あなた)';
        document.getElementById('player2Name').textContent = roomData.player1.name;
    }

    // ルームの変更を監視
    const roomRef = database.ref('rooms/' + currentRoom);
    roomRef.on('value', (snapshot) => {
        const data = snapshot.val();
        if (data) {
            updateGameState(data);
        }
    });
}

// ゲーム状態を更新
function updateGameState(roomData) {
    if (!roomData) return;

    const isPlayer1 = playerId === roomData.player1?.id;
    const myData = isPlayer1 ? roomData.player1 : roomData.player2;
    const opponentData = isPlayer1 ? roomData.player2 : roomData.player1;

    if (!myData || !opponentData) return;

    // 選択状態を表示（自分が左、相手が右）
    document.getElementById('player1Choice').textContent = myData.choice ? '✓' : '?';
    document.getElementById('player2Choice').textContent = opponentData.choice ? '✓' : '?';

    // スコア更新
    myScore = myData.score || 0;
    opponentScore = opponentData.score || 0;
    document.getElementById('myScore').textContent = myScore;
    document.getElementById('opponentScore').textContent = opponentScore;

    // 両方が選択したら結果を判定
    if (myData.choice && opponentData.choice && !document.getElementById('result').classList.contains('win') && 
        !document.getElementById('result').classList.contains('lose') && 
        !document.getElementById('result').classList.contains('draw')) {
        setTimeout(() => {
            showResult(myData.choice, opponentData.choice);
        }, 500);
    }
}

// 手を選択
async function makeChoice(choice) {
    // すでに選択済みの場合は何もしない
    const choiceDisplays = document.querySelectorAll('.choice-btn');
    const alreadySelected = Array.from(choiceDisplays).some(btn => btn.classList.contains('selected'));
    if (alreadySelected) return;

    const roomRef = database.ref('rooms/' + currentRoom);
    const snapshot = await roomRef.once('value');
    const roomData = snapshot.val();

    if (!roomData) return;

    const isPlayer1 = playerId === roomData.player1.id;
    const playerPath = isPlayer1 ? 'player1' : 'player2';

    await roomRef.child(playerPath).update({
        choice: choice
    });

    // ボタンを無効化
    choiceBtns.forEach(btn => {
        btn.disabled = true;
        if (btn.dataset.choice === choice) {
            btn.classList.add('selected');
        }
    });

    document.getElementById('gameControls').style.opacity = '0.5';
}

// 結果を表示
async function showResult(myChoice, opponentChoice) {
    const choiceEmoji = {
        rock: '✊',
        paper: '✋',
        scissors: '✌️'
    };

    // 絵文字で選択を表示
    document.getElementById('player1Choice').textContent = choiceEmoji[myChoice];
    document.getElementById('player2Choice').textContent = choiceEmoji[opponentChoice];

    const result = getWinner(myChoice, opponentChoice);
    const resultEl = document.getElementById('result');
    const resultText = document.getElementById('resultText');

    resultEl.classList.remove('win', 'lose', 'draw', 'hidden');

    if (result === 'win') {
        resultText.textContent = '🎉 あなたの勝ち！';
        resultEl.classList.add('win');
        await updateScore('win');
    } else if (result === 'lose') {
        resultText.textContent = '😢 あなたの負け...';
        resultEl.classList.add('lose');
    } else {
        resultText.textContent = '🤝 引き分け';
        resultEl.classList.add('draw');
    }

    document.getElementById('gameControls').style.display = 'none';
}

// 勝者判定
function getWinner(myChoice, opponentChoice) {
    if (myChoice === opponentChoice) return 'draw';
    
    const winConditions = {
        rock: 'scissors',
        paper: 'rock',
        scissors: 'paper'
    };

    return winConditions[myChoice] === opponentChoice ? 'win' : 'lose';
}

// スコア更新
async function updateScore(result) {
    if (result === 'draw') return;

    const roomRef = database.ref('rooms/' + currentRoom);
    const snapshot = await roomRef.once('value');
    const roomData = snapshot.val();

    const isPlayer1 = playerId === roomData.player1.id;
    const playerPath = isPlayer1 ? 'player1' : 'player2';

    if (result === 'win') {
        await roomRef.child(playerPath).update({
            score: (roomData[isPlayer1 ? 'player1' : 'player2'].score || 0) + 1
        });
    }
}

// ゲームリセット
async function resetGame() {
    const roomRef = database.ref('rooms/' + currentRoom);
    const snapshot = await roomRef.once('value');
    const roomData = snapshot.val();

    if (!roomData) return;

    const isPlayer1 = playerId === roomData.player1.id;

    // 自分の選択をリセット
    await roomRef.child(isPlayer1 ? 'player1' : 'player2').update({
        choice: null
    });

    // UI リセット
    document.getElementById('result').classList.add('hidden');
    document.getElementById('result').classList.remove('win', 'lose', 'draw');
    document.getElementById('gameControls').style.display = 'block';
    document.getElementById('gameControls').style.opacity = '1';
    
    choiceBtns.forEach(btn => {
        btn.disabled = false;
        btn.classList.remove('selected');
    });

    document.getElementById('player1Choice').textContent = '?';
    document.getElementById('player2Choice').textContent = '?';
}

// ルーム退出
async function leaveRoom() {
    if (currentRoom) {
        const roomRef = database.ref('rooms/' + currentRoom);
        await roomRef.remove();
    }

    currentRoom = null;
    playerId = null;
    playerName = null;
    myScore = 0;
    opponentScore = 0;

    document.getElementById('roomId').value = '';
    document.getElementById('playerName').value = '';
    
    showScreen('lobby');
}

// ページ離脱時のクリーンアップ
window.addEventListener('beforeunload', () => {
    if (currentRoom) {
        const roomRef = database.ref('rooms/' + currentRoom);
        roomRef.remove();
    }
});
