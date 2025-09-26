// Chess game implementation
        document.addEventListener('DOMContentLoaded', function() {
            // Game state
            const gameState = {
                board: [],
                currentPlayer: 'white',
                selectedPiece: null,
                validMoves: [],
                moveHistory: [],
                gameOver: false,
                check: false,
                checkmate: false,
                enPassantTarget: null,
                castlingRights: {
                    white: { kingSide: true, queenSide: true },
                    black: { kingSide: true, queenSide: true }
                },
                kingPosition: { white: { row: 7, col: 4 }, black: { row: 0, col: 4 } },
                halfMoveClock: 0,
                fullMoveNumber: 1,
                moveStack: [] // For undo functionality
            };

            // Piece representations
            const pieces = {
                empty: '',
                white: {
                    pawn: '♙',
                    rook: '♖',
                    knight: '♘',
                    bishop: '♗',
                    queen: '♕',
                    king: '♔'
                },
                black: {
                    pawn: '♟',
                    rook: '♜',
                    knight: '♞',
                    bishop: '♝',
                    queen: '♛',
                    king: '♚'
                }
            };

            // Initialize the board
            function initializeBoard() {
                // Create empty 8x8 board
                gameState.board = Array(8).fill().map(() => Array(8).fill({ type: 'empty', color: '' }));
                
                // Set up pawns
                for (let col = 0; col < 8; col++) {
                    gameState.board[1][col] = { type: 'pawn', color: 'black', hasMoved: false };
                    gameState.board[6][col] = { type: 'pawn', color: 'white', hasMoved: false };
                }
                
                // Set up other pieces
                const backRank = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
                for (let col = 0; col < 8; col++) {
                    gameState.board[0][col] = { type: backRank[col], color: 'black', hasMoved: false };
                    gameState.board[7][col] = { type: backRank[col], color: 'white', hasMoved: false };
                }
                
                renderBoard();
                updateStatus();
            }

            // Render the chessboard
            function renderBoard() {
                const chessboard = document.getElementById('chessboard');
                chessboard.innerHTML = '';
                
                for (let row = 0; row < 8; row++) {
                    for (let col = 0; col < 8; col++) {
                        const square = document.createElement('div');
                        square.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                        square.dataset.row = row;
                        square.dataset.col = col;
                        
                        // Add coordinates for the first row and column
                        if (row === 7) {
                            const fileCoord = document.createElement('div');
                            fileCoord.className = 'coordinates file-coord';
                            fileCoord.textContent = String.fromCharCode(97 + col); // a-h
                            square.appendChild(fileCoord);
                        }
                        
                        if (col === 0) {
                            const rankCoord = document.createElement('div');
                            rankCoord.className = 'coordinates rank-coord';
                            rankCoord.textContent = 8 - row; // 8-1
                            square.appendChild(rankCoord);
                        }
                        
                        // Add piece if present
                        const piece = gameState.board[row][col];
                        if (piece.type !== 'empty') {
                            square.textContent = pieces[piece.color][piece.type];
                            square.style.cursor = 'pointer';
                        }
                        
                        square.addEventListener('click', () => handleSquareClick(row, col));
                        chessboard.appendChild(square);
                    }
                }
                
                updateBoardHighlights();
            }

            // Update board highlights for selected piece and valid moves
            function updateBoardHighlights() {
                // Clear previous highlights
                document.querySelectorAll('.square').forEach(square => {
                    square.classList.remove('selected', 'valid-move', 'capture-move', 'in-check');
                });
                
                // Highlight selected piece
                if (gameState.selectedPiece) {
                    const [row, col] = gameState.selectedPiece;
                    const square = document.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
                    if (square) square.classList.add('selected');
                }
                
                // Highlight valid moves
                gameState.validMoves.forEach(move => {
                    const square = document.querySelector(`.square[data-row="${move.row}"][data-col="${move.col}"]`);
                    if (square) {
                        if (gameState.board[move.row][move.col].type !== 'empty') {
                            square.classList.add('capture-move');
                        } else {
                            square.classList.add('valid-move');
                        }
                    }
                });
                
                // Highlight king in check
                if (gameState.check) {
                    const kingPos = gameState.kingPosition[gameState.currentPlayer];
                    const square = document.querySelector(`.square[data-row="${kingPos.row}"][data-col="${kingPos.col}"]`);
                    if (square) square.classList.add('in-check');
                }
            }

            // Handle square click
            function handleSquareClick(row, col) {
                if (gameState.gameOver || gameState.currentPlayer === 'black') return;
                
                const piece = gameState.board[row][col];
                
                // If a piece is already selected
                if (gameState.selectedPiece) {
                    const [selectedRow, selectedCol] = gameState.selectedPiece;
                    
                    // Check if the clicked square is a valid move
                    const isValidMove = gameState.validMoves.some(move => 
                        move.row === row && move.col === col
                    );
                    
                    if (isValidMove) {
                        // Make the move
                        makeMove(selectedRow, selectedCol, row, col);
                        gameState.selectedPiece = null;
                        gameState.validMoves = [];
                        
                        // AI makes a move after a short delay
                        if (!gameState.gameOver) {
                            setTimeout(() => {
                                makeAIMove();
                            }, 500);
                        }
                    } else {
                        // If clicking on another piece of the same color, select that piece instead
                        if (piece.color === 'white') {
                            gameState.selectedPiece = [row, col];
                            gameState.validMoves = calculateValidMoves(row, col);
                        } else {
                            // Deselect if clicking on an empty square or opponent piece
                            gameState.selectedPiece = null;
                            gameState.validMoves = [];
                        }
                    }
                } else {
                    // Select a piece if it's the current player's color
                    if (piece.color === 'white') {
                        gameState.selectedPiece = [row, col];
                        gameState.validMoves = calculateValidMoves(row, col);
                    }
                }
                
                renderBoard();
            }

            // Calculate valid moves for a piece
            function calculateValidMoves(row, col) {
                const piece = gameState.board[row][col];
                if (piece.type === 'empty' || piece.color !== gameState.currentPlayer) return [];
                
                let moves = [];
                
                switch (piece.type) {
                    case 'pawn':
                        moves = calculatePawnMoves(row, col, piece.color);
                        break;
                    case 'rook':
                        moves = calculateRookMoves(row, col, piece.color);
                        break;
                    case 'knight':
                        moves = calculateKnightMoves(row, col, piece.color);
                        break;
                    case 'bishop':
                        moves = calculateBishopMoves(row, col, piece.color);
                        break;
                    case 'queen':
                        moves = calculateQueenMoves(row, col, piece.color);
                        break;
                    case 'king':
                        moves = calculateKingMoves(row, col, piece.color);
                        break;
                }
                
                // Filter out moves that would leave the king in check
                return moves.filter(move => {
                    // Create a copy of the board to test the move
                    const boardCopy = JSON.parse(JSON.stringify(gameState.board));
                    const kingPosCopy = JSON.parse(JSON.stringify(gameState.kingPosition));
                    
                    // Apply the move to the copy
                    const pieceToMove = boardCopy[row][col];
                    boardCopy[move.row][move.col] = {...pieceToMove};
                    boardCopy[row][col] = { type: 'empty', color: '' };
                    
                    // Update king position if moving the king
                    if (pieceToMove.type === 'king') {
                        kingPosCopy[pieceToMove.color] = { row: move.row, col: move.col };
                    }
                    
                    // Check if the king would be in check after this move
                    return !isKingInCheck(pieceToMove.color, boardCopy, kingPosCopy);
                });
            }

            // Calculate pawn moves
            function calculatePawnMoves(row, col, color) {
                const moves = [];
                const direction = color === 'white' ? -1 : 1;
                const startRow = color === 'white' ? 6 : 1;
                
                // Move forward one square
                if (isInBounds(row + direction, col) && 
                    gameState.board[row + direction][col].type === 'empty') {
                    moves.push({ row: row + direction, col: col });
                    
                    // Move forward two squares from starting position
                    if (row === startRow && 
                        gameState.board[row + 2 * direction][col].type === 'empty') {
                        moves.push({ row: row + 2 * direction, col: col });
                    }
                }
                
                // Capture diagonally
                const captureDirections = [[direction, -1], [direction, 1]];
                for (const [dRow, dCol] of captureDirections) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const targetPiece = gameState.board[newRow][newCol];
                        
                        // Regular capture
                        if (targetPiece.type !== 'empty' && targetPiece.color !== color) {
                            moves.push({ row: newRow, col: newCol });
                        }
                        
                        // En passant capture
                        if (gameState.enPassantTarget && 
                            gameState.enPassantTarget.row === newRow && 
                            gameState.enPassantTarget.col === newCol) {
                            moves.push({ row: newRow, col: newCol, isEnPassant: true });
                        }
                    }
                }
                
                return moves;
            }

            // Calculate rook moves
            function calculateRookMoves(row, col, color) {
                return calculateSlidingMoves(row, col, color, [
                    [0, 1], [1, 0], [0, -1], [-1, 0]  // Right, down, left, up
                ]);
            }

            // Calculate bishop moves
            function calculateBishopMoves(row, col, color) {
                return calculateSlidingMoves(row, col, color, [
                    [1, 1], [1, -1], [-1, 1], [-1, -1]  // Diagonals
                ]);
            }

            // Calculate queen moves
            function calculateQueenMoves(row, col, color) {
                return calculateSlidingMoves(row, col, color, [
                    [0, 1], [1, 0], [0, -1], [-1, 0],  // Straight
                    [1, 1], [1, -1], [-1, 1], [-1, -1]  // Diagonals
                ]);
            }

            // Calculate sliding moves (for rook, bishop, queen)
            function calculateSlidingMoves(row, col, color, directions) {
                const moves = [];
                
                for (const [dRow, dCol] of directions) {
                    let newRow = row + dRow;
                    let newCol = col + dCol;
                    
                    while (isInBounds(newRow, newCol)) {
                        const targetPiece = gameState.board[newRow][newCol];
                        
                        if (targetPiece.type === 'empty') {
                            moves.push({ row: newRow, col: newCol });
                        } else {
                            if (targetPiece.color !== color) {
                                moves.push({ row: newRow, col: newCol });
                            }
                            break; // Stop when we hit a piece
                        }
                        
                        newRow += dRow;
                        newCol += dCol;
                    }
                }
                
                return moves;
            }

            // Calculate knight moves
            function calculateKnightMoves(row, col, color) {
                const moves = [];
                const knightMoves = [
                    [2, 1], [2, -1], [-2, 1], [-2, -1],
                    [1, 2], [1, -2], [-1, 2], [-1, -2]
                ];
                
                for (const [dRow, dCol] of knightMoves) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const targetPiece = gameState.board[newRow][newCol];
                        
                        if (targetPiece.type === 'empty' || targetPiece.color !== color) {
                            moves.push({ row: newRow, col: newCol });
                        }
                    }
                }
                
                return moves;
            }

            // Calculate king moves
            function calculateKingMoves(row, col, color) {
                const moves = [];
                const kingMoves = [
                    [1, 0], [1, 1], [0, 1], [-1, 1],
                    [-1, 0], [-1, -1], [0, -1], [1, -1]
                ];
                
                for (const [dRow, dCol] of kingMoves) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const targetPiece = gameState.board[newRow][newCol];
                        
                        if (targetPiece.type === 'empty' || targetPiece.color !== color) {
                            moves.push({ row: newRow, col: newCol });
                        }
                    }
                }
                
                // Castling moves
                if (!gameState.board[row][col].hasMoved && !gameState.check) {
                    const castlingRights = gameState.castlingRights[color];
                    
                    // Kingside castling
                    if (castlingRights.kingSide && 
                        gameState.board[row][col+1].type === 'empty' && 
                        gameState.board[row][col+2].type === 'empty' &&
                        !isSquareAttacked(row, col+1, color) &&
                        !isSquareAttacked(row, col+2, color)) {
                        moves.push({ row: row, col: col+2, isCastling: true, side: 'king' });
                    }
                    
                    // Queenside castling
                    if (castlingRights.queenSide && 
                        gameState.board[row][col-1].type === 'empty' && 
                        gameState.board[row][col-2].type === 'empty' &&
                        gameState.board[row][col-3].type === 'empty' &&
                        !isSquareAttacked(row, col-1, color) &&
                        !isSquareAttacked(row, col-2, color)) {
                        moves.push({ row: row, col: col-2, isCastling: true, side: 'queen' });
                    }
                }
                
                return moves;
            }

            // Check if a square is attacked by the opponent
            function isSquareAttacked(row, col, color, board = gameState.board) {
                const opponentColor = color === 'white' ? 'black' : 'white';
                
                // Check for pawn attacks
                const pawnDirection = color === 'white' ? 1 : -1;
                const pawnAttacks = [[pawnDirection, -1], [pawnDirection, 1]];
                
                for (const [dRow, dCol] of pawnAttacks) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const piece = board[newRow][newCol];
                        if (piece.type === 'pawn' && piece.color === opponentColor) {
                            return true;
                        }
                    }
                }
                
                // Check for knight attacks
                const knightMoves = [
                    [2, 1], [2, -1], [-2, 1], [-2, -1],
                    [1, 2], [1, -2], [-1, 2], [-1, -2]
                ];
                
                for (const [dRow, dCol] of knightMoves) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const piece = board[newRow][newCol];
                        if (piece.type === 'knight' && piece.color === opponentColor) {
                            return true;
                        }
                    }
                }
                
                // Check for king attacks (adjacent squares)
                const kingMoves = [
                    [1, 0], [1, 1], [0, 1], [-1, 1],
                    [-1, 0], [-1, -1], [0, -1], [1, -1]
                ];
                
                for (const [dRow, dCol] of kingMoves) {
                    const newRow = row + dRow;
                    const newCol = col + dCol;
                    
                    if (isInBounds(newRow, newCol)) {
                        const piece = board[newRow][newCol];
                        if (piece.type === 'king' && piece.color === opponentColor) {
                            return true;
                        }
                    }
                }
                
                // Check for sliding pieces (rook, bishop, queen)
                const slidingDirections = [
                    [0, 1], [1, 0], [0, -1], [-1, 0],  // Rook directions
                    [1, 1], [1, -1], [-1, 1], [-1, -1]  // Bishop directions
                ];
                
                for (const [dRow, dCol] of slidingDirections) {
                    let newRow = row + dRow;
                    let newCol = col + dCol;
                    
                    while (isInBounds(newRow, newCol)) {
                        const piece = board[newRow][newCol];
                        
                        if (piece.type !== 'empty') {
                            if (piece.color === opponentColor) {
                                // Check if the piece can attack in this direction
                                const isRookDirection = dRow === 0 || dCol === 0;
                                const isBishopDirection = Math.abs(dRow) === Math.abs(dCol);
                                
                                if ((isRookDirection && (piece.type === 'rook' || piece.type === 'queen')) ||
                                    (isBishopDirection && (piece.type === 'bishop' || piece.type === 'queen'))) {
                                    return true;
                                }
                            }
                            break; // Stop when we hit any piece
                        }
                        
                        newRow += dRow;
                        newCol += dCol;
                    }
                }
                
                return false;
            }

            // Check if coordinates are within the board
            function isInBounds(row, col) {
                return row >= 0 && row < 8 && col >= 0 && col < 8;
            }

            // Make a move on the board
            function makeMove(fromRow, fromCol, toRow, toCol) {
                // Save state for undo
                const moveState = {
                    board: JSON.parse(JSON.stringify(gameState.board)),
                    currentPlayer: gameState.currentPlayer,
                    enPassantTarget: gameState.enPassantTarget,
                    castlingRights: JSON.parse(JSON.stringify(gameState.castlingRights)),
                    kingPosition: JSON.parse(JSON.stringify(gameState.kingPosition)),
                    halfMoveClock: gameState.halfMoveClock,
                    fullMoveNumber: gameState.fullMoveNumber,
                    check: gameState.check,
                    checkmate: gameState.checkmate
                };
                gameState.moveStack.push(moveState);
                
                const piece = gameState.board[fromRow][fromCol];
                const targetPiece = gameState.board[toRow][toCol];
                
                // Record the move for history
                const moveNotation = getMoveNotation(fromRow, fromCol, toRow, toCol, targetPiece.type !== 'empty');
                gameState.moveHistory.push(moveNotation);
                updateMoveHistory();
                
                // Handle special moves
                if (piece.type === 'pawn') {
                    // Check for en passant
                    const move = gameState.validMoves.find(m => m.row === toRow && m.col === toCol && m.isEnPassant);
                    if (move) {
                        // Remove the captured pawn
                        const capturedPawnRow = fromRow;
                        const capturedPawnCol = toCol;
                        gameState.board[capturedPawnRow][capturedPawnCol] = { type: 'empty', color: '' };
                    }
                    
                    // Check for pawn promotion
                    if ((piece.color === 'white' && toRow === 0) || 
                        (piece.color === 'black' && toRow === 7)) {
                        showPromotionModal(fromRow, fromCol, toRow, toCol, piece.color);
                        return; // Wait for promotion selection
                    }
                    
                    // Set en passant target for double pawn moves
                    if (Math.abs(fromRow - toRow) === 2) {
                        gameState.enPassantTarget = { 
                            row: (fromRow + toRow) / 2, 
                            col: toCol 
                        };
                    } else {
                        gameState.enPassantTarget = null;
                    }
                } else {
                    gameState.enPassantTarget = null;
                }
                
                // Handle castling
                if (piece.type === 'king') {
                    const move = gameState.validMoves.find(m => m.row === toRow && m.col === toCol && m.isCastling);
                    if (move) {
                        // Move the rook
                        const rookFromCol = move.side === 'king' ? 7 : 0;
                        const rookToCol = move.side === 'king' ? toCol - 1 : toCol + 1;
                        
                        gameState.board[toRow][rookToCol] = {...gameState.board[toRow][rookFromCol]};
                        gameState.board[toRow][rookFromCol] = { type: 'empty', color: '' };
                        
                        // Mark rook as moved
                        gameState.board[toRow][rookToCol].hasMoved = true;
                    }
                    
                    // Update king position
                    gameState.kingPosition[piece.color] = { row: toRow, col: toCol };
                    
                    // Remove castling rights
                    gameState.castlingRights[piece.color] = { kingSide: false, queenSide: false };
                }
                
                // Update castling rights if rook moves
                if (piece.type === 'rook') {
                    if (fromCol === 0) { // Queenside rook
                        gameState.castlingRights[piece.color].queenSide = false;
                    } else if (fromCol === 7) { // Kingside rook
                        gameState.castlingRights[piece.color].kingSide = false;
                    }
                }
                
                // Update castling rights if rook is captured
                if (targetPiece.type === 'rook') {
                    if (toCol === 0) { // Queenside rook
                        gameState.castlingRights[targetPiece.color].queenSide = false;
                    } else if (toCol === 7) { // Kingside rook
                        gameState.castlingRights[targetPiece.color].kingSide = false;
                    }
                }
                
                // Move the piece
                gameState.board[toRow][toCol] = {...piece};
                gameState.board[fromRow][fromCol] = { type: 'empty', color: '' };
                
                // Mark the piece as moved
                gameState.board[toRow][toCol].hasMoved = true;
                
                // Update game state
                gameState.halfMoveClock = (piece.type === 'pawn' || targetPiece.type !== 'empty') ? 0 : gameState.halfMoveClock + 1;
                
                if (gameState.currentPlayer === 'black') {
                    gameState.fullMoveNumber++;
                }
                
                // Switch player
                gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';
                
                // Check for check and checkmate
                gameState.check = isKingInCheck(gameState.currentPlayer);
                gameState.checkmate = gameState.check && isCheckmate(gameState.currentPlayer);
                
                // Update game status
                updateStatus();
                
                // Render the board
                renderBoard();
            }

            // Complete a move with pawn promotion
            function completeMoveWithPromotion(fromRow, fromCol, toRow, toCol, promotionType) {
                // Move the piece
                const piece = gameState.board[fromRow][fromCol];
                gameState.board[toRow][toCol] = { type: promotionType, color: piece.color, hasMoved: true };
                gameState.board[fromRow][fromCol] = { type: 'empty', color: '' };
                
                // Update game state
                gameState.halfMoveClock = 0;
                
                if (gameState.currentPlayer === 'black') {
                    gameState.fullMoveNumber++;
                }
                
                // Switch player
                gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';
                
                // Check for check and checkmate
                gameState.check = isKingInCheck(gameState.currentPlayer);
                gameState.checkmate = gameState.check && isCheckmate(gameState.currentPlayer);
                
                // Update game status
                updateStatus();
                
                // Render the board
                renderBoard();
                
                // Hide promotion modal
                document.getElementById('promotionModal').style.display = 'none';
                
                // AI makes a move after a short delay
                if (!gameState.gameOver) {
                    setTimeout(() => {
                        makeAIMove();
                    }, 500);
                }
            }

            // Show promotion modal
            function showPromotionModal(fromRow, fromCol, toRow, toCol, color) {
                const modal = document.getElementById('promotionModal');
                const options = document.getElementById('promotionOptions');
                options.innerHTML = '';
                
                const promotionPieces = ['queen', 'rook', 'bishop', 'knight'];
                
                promotionPieces.forEach(pieceType => {
                    const pieceOption = document.createElement('div');
                    pieceOption.className = 'promotion-piece';
                    pieceOption.textContent = pieces[color][pieceType];
                    pieceOption.addEventListener('click', () => {
                        completeMoveWithPromotion(fromRow, fromCol, toRow, toCol, pieceType);
                    });
                    options.appendChild(pieceOption);
                });
                
                modal.style.display = 'flex';
            }

            // Check if king is in check
            function isKingInCheck(color, board = gameState.board, kingPosition = gameState.kingPosition) {
                const kingPos = kingPosition[color];
                return isSquareAttacked(kingPos.row, kingPos.col, color, board);
            }

            // Check if it's checkmate
            function isCheckmate(color) {
                // If king is not in check, it's not checkmate
                if (!isKingInCheck(color)) return false;
                
                // Check if any piece can make a legal move
                for (let row = 0; row < 8; row++) {
                    for (let col = 0; col < 8; col++) {
                        const piece = gameState.board[row][col];
                        if (piece.color === color) {
                            const moves = calculateValidMoves(row, col);
                            if (moves.length > 0) {
                                return false; // There's at least one legal move
                            }
                        }
                    }
                }
                
                return true; // No legal moves and king is in check
            }

            // Get algebraic notation for a move
            function getMoveNotation(fromRow, fromCol, toRow, toCol, isCapture) {
                const piece = gameState.board[fromRow][fromCol];
                const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
                const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
                
                let notation = '';
                
                if (piece.type !== 'pawn') {
                    notation += piece.type === 'knight' ? 'N' : piece.type.charAt(0).toUpperCase();
                }
                
                if (isCapture && piece.type === 'pawn') {
                    notation += files[fromCol];
                }
                
                if (isCapture) {
                    notation += 'x';
                }
                
                notation += files[toCol] + ranks[toRow];
                
                // Check for check or checkmate
                if (gameState.checkmate) {
                    notation += '#';
                } else if (gameState.check) {
                    notation += '+';
                }
                
                return notation;
            }

            // Update move history display
            function updateMoveHistory() {
                const movesList = document.getElementById('movesList');
                movesList.innerHTML = '';
                
                for (let i = 0; i < gameState.moveHistory.length; i += 2) {
                    const moveNumber = Math.floor(i/2) + 1;
                    const whiteMove = gameState.moveHistory[i];
                    const blackMove = gameState.moveHistory[i+1] || '';
                    
                    const moveElement = document.createElement('div');
                    moveElement.className = 'move';
                    moveElement.textContent = `${moveNumber}. ${whiteMove} ${blackMove}`;
                    movesList.appendChild(moveElement);
                }
                
                // Scroll to bottom
                movesList.scrollTop = movesList.scrollHeight;
            }

            // Update game status display
            function updateStatus() {
                const statusElement = document.getElementById('status');
                
                if (gameState.checkmate) {
                    const winner = gameState.currentPlayer === 'white' ? 'Black' : 'White';
                    statusElement.textContent = `Checkmate! ${winner} wins!`;
                    gameState.gameOver = true;
                } else if (gameState.check) {
                    statusElement.textContent = `${gameState.currentPlayer === 'white' ? 'Black' : 'White'} is in check!`;
                } else if (gameState.gameOver) {
                    statusElement.textContent = 'Game over!';
                } else {
                    statusElement.textContent = `${gameState.currentPlayer === 'white' ? 'Your turn' : 'Computer thinking...'}`;
                }
            }

            // Make AI move
            function makeAIMove() {
                if (gameState.gameOver || gameState.currentPlayer !== 'black') return;
                
                // Simple AI: evaluate all possible moves and pick the best one
                let bestMove = null;
                let bestScore = -Infinity;
                
                // Get all possible moves for black pieces
                for (let row = 0; row < 8; row++) {
                    for (let col = 0; col < 8; col++) {
                        const piece = gameState.board[row][col];
                        if (piece.color === 'black') {
                            const moves = calculateValidMoves(row, col);
                            
                            for (const move of moves) {
                                // Evaluate the move
                                const score = evaluateMove(row, col, move.row, move.col);
                                
                                if (score > bestScore) {
                                    bestScore = score;
                                    bestMove = { fromRow: row, fromCol: col, toRow: move.row, toCol: move.col };
                                }
                            }
                        }
                    }
                }
                
                // Make the best move
                if (bestMove) {
                    makeMove(bestMove.fromRow, bestMove.fromCol, bestMove.toRow, bestMove.toCol);
                }
            }

            // Evaluate a move for the AI
            function evaluateMove(fromRow, fromCol, toRow, toCol) {
                let score = 0;
                const piece = gameState.board[fromRow][fromCol];
                const targetPiece = gameState.board[toRow][toCol];
                
                // Piece values
                const pieceValues = {
                    pawn: 10,
                    knight: 30,
                    bishop: 30,
                    rook: 50,
                    queen: 90,
                    king: 900
                };
                
                // Capture: add value of captured piece
                if (targetPiece.type !== 'empty') {
                    score += pieceValues[targetPiece.type];
                }
                
                // Move to center: better control
                const centerControl = [
                    [3, 3], [3, 4], [4, 3], [4, 4]
                ];
                
                for (const [centerRow, centerCol] of centerControl) {
                    if (toRow === centerRow && toCol === centerCol) {
                        score += 5;
                    }
                }
                
                // Check: good to put opponent in check
                // Create a temporary board to test the move
                const boardCopy = JSON.parse(JSON.stringify(gameState.board));
                const kingPosCopy = JSON.parse(JSON.stringify(gameState.kingPosition));
                
                // Apply the move to the copy
                boardCopy[toRow][toCol] = {...piece};
                boardCopy[fromRow][fromCol] = { type: 'empty', color: '' };
                
                // Update king position if moving the king
                if (piece.type === 'king') {
                    kingPosCopy[piece.color] = { row: toRow, col: toCol };
                }
                
                // Check if this move puts the opponent in check
                if (isKingInCheck('white', boardCopy, kingPosCopy)) {
                    score += 20;
                }
                
                return score;
            }

            // Undo the last move
            function undoMove() {
                if (gameState.moveStack.length === 0) return;
                
                const lastState = gameState.moveStack.pop();
                
                gameState.board = lastState.board;
                gameState.currentPlayer = lastState.currentPlayer;
                gameState.enPassantTarget = lastState.enPassantTarget;
                gameState.castlingRights = lastState.castlingRights;
                gameState.kingPosition = lastState.kingPosition;
                gameState.halfMoveClock = lastState.halfMoveClock;
                gameState.fullMoveNumber = lastState.fullMoveNumber;
                gameState.check = lastState.check;
                gameState.checkmate = lastState.checkmate;
                gameState.gameOver = false;
                
                // Remove the last move from history
                if (gameState.moveHistory.length > 0) {
                    gameState.moveHistory.pop();
                    if (gameState.currentPlayer === 'white') {
                        gameState.moveHistory.pop(); // Remove both white and black moves
                    }
                }
                
                gameState.selectedPiece = null;
                gameState.validMoves = [];
                
                updateMoveHistory();
                updateStatus();
                renderBoard();
            }

            // Initialize the game
            initializeBoard();

            // Set up event listeners for buttons
            document.getElementById('newGame').addEventListener('click', () => {
                // Reset game state
                gameState.currentPlayer = 'white';
                gameState.selectedPiece = null;
                gameState.validMoves = [];
                gameState.moveHistory = [];
                gameState.moveStack = [];
                gameState.gameOver = false;
                gameState.check = false;
                gameState.checkmate = false;
                gameState.enPassantTarget = null;
                gameState.castlingRights = {
                    white: { kingSide: true, queenSide: true },
                    black: { kingSide: true, queenSide: true }
                };
                gameState.kingPosition = { white: { row: 7, col: 4 }, black: { row: 0, col: 4 } };
                gameState.halfMoveClock = 0;
                gameState.fullMoveNumber = 1;
                
                // Reinitialize the board
                initializeBoard();
            });

            document.getElementById('undoMove').addEventListener('click', () => {
                undoMove();
            });

            document.getElementById('hint').addEventListener('click', () => {
                if (gameState.currentPlayer === 'white' && !gameState.gameOver) {
                    // Find and highlight a good move for the player
                    let bestMove = null;
                    let bestScore = -Infinity;
                    
                    for (let row = 0; row < 8; row++) {
                        for (let col = 0; col < 8; col++) {
                            const piece = gameState.board[row][col];
                            if (piece.color === 'white') {
                                const moves = calculateValidMoves(row, col);
                                
                                for (const move of moves) {
                                    // Evaluate the move
                                    const score = evaluateMove(row, col, move.row, move.col);
                                    
                                    if (score > bestScore) {
                                        bestScore = score;
                                        bestMove = { fromRow: row, fromCol: col, toRow: move.row, toCol: move.col };
                                    }
                                }
                            }
                        }
                    }
                    
                    if (bestMove) {
                        // Highlight the suggested move
                        gameState.selectedPiece = [bestMove.fromRow, bestMove.fromCol];
                        gameState.validMoves = [{ row: bestMove.toRow, col: bestMove.toCol }];
                        renderBoard();
                        
                        // Reset after a few seconds
                        setTimeout(() => {
                            gameState.selectedPiece = null;
                            gameState.validMoves = [];
                            renderBoard();
                        }, 3000);
                    }
                }
            });

            document.getElementById('settings').addEventListener('click', () => {
                alert('You know all rules ⚙️.');
            });
        });
