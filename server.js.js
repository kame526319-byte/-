const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

// インターネット公開時にサーバーが指定するポート、または3000番を使用
const PORT = process.env.PORT || 3000;

// index.htmlを画面として表示する
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

// プレイヤーの状態を管理
let players = {};

io.on('connection', (socket) => {
    console.log('ユーザーが接続しました:', socket.id);

    // 2人目まではプレイヤー、それ以降は観戦者として扱う
    if (Object.keys(players).length < 2) {
        players[socket.id] = { choice: null };
        socket.emit('info', 'あなたはプレイヤーです。手を選んでください。');
    } else {
        socket.emit('info', '満員です。観戦モードです。');
    }

    // プレイヤーが手（グー・チョキ・パー）を選んだとき
    socket.on('janken-choice', (choice) => {
        if (players[socket.id]) {
            players[socket.id].choice = choice;
            socket.emit('info', `あなたは「${choice}」を選びました。相手を待っています...`);
            
            // 両者の手が揃ったかチェック
            checkResult();
        }
    });

    // 接続が切れたとき
    socket.on('disconnect', () => {
        console.log('ユーザーが切断しました:', socket.id);
        delete players[socket.id];
        io.emit('info', 'プレイヤーが切断されました。ゲームをリセットします。');
        resetGame();
    });
});

// 勝敗判定のロジック
function checkResult() {
    const ids = Object.keys(players);
    if (ids.length === 2 && players[ids[0]].choice && players[ids[1]].choice) {
        const p1 = players[ids[0]];
        const p2 = players[ids[1]];

        let result1 = '';
        let result2 = '';

        if (p1.choice === p2.choice) {
            result1 = result2 = 'あいこ！';
        } else if (
            (p1.choice === 'グー' && p2.choice === 'チョキ') ||
            (p1.choice === 'チョキ' && p2.choice === 'パー') ||
            (p1.choice === 'パー' && p2.choice === 'グー')
        ) {
            result1 = 'お前の勝ち　やるやん';
            result2 = '俺の勝ち　なんで負けたか明日まで考えといてください';
        } else {
            result1 = '俺の勝ち　なんで負けたか明日まで考えといてください';
            result2 = 'お前の勝ち　やるやん';
        }

        // それぞれのプレイヤーに個別の結果を送信（カンニング防止）
        io.to(ids[0]).emit('result', { myChoice: p1.choice, enemyChoice: p2.choice, msg: result1 });
        io.to(ids[1]).emit('result', { myChoice: p2.choice, enemyChoice: p1.choice, msg: result2 });

        // 次のゲームのためにリセット
        resetGame();
    }
}

function resetGame() {
    for (let id in players) {
        players[id].choice = null;
    }
}

http.listen(PORT, () => {
    console.log(`サーバーが起動しました！ポート番号: ${PORT}`);
});