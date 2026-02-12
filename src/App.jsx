import React, { useState, useEffect, useRef } from 'react';
import { Share2, Plus, Trash2, Grid, Play, Download, FileText, Image as ImageIcon, Shuffle, Eraser } from 'lucide-react';

export default function App() {
  const [words, setWords] = useState([{ word: '', clue: '' }]);
  const [bulkInput, setBulkInput] = useState('');
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [puzzle, setPuzzle] = useState(null);
  const [userAnswers, setUserAnswers] = useState({});
  const [mode, setMode] = useState('create'); // 'create', 'solve'
  const [shareLink, setShareLink] = useState('');
  const [checkedAnswers, setCheckedAnswers] = useState({});
  const [showPrompt, setShowPrompt] = useState(false);
  const [activeDirection, setActiveDirection] = useState('across');
  const [activeCell, setActiveCell] = useState(null);
  const puzzleRef = useRef(null);
  const inputRefs = useRef({});

  // Load puzzle from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const puzzleData = params.get('puzzle');
    if (puzzleData) {
      try {
        const decoded = JSON.parse(atob(puzzleData));
        setPuzzle(decoded);
        setMode('solve');
      } catch (e) {
        console.error('Fehler beim Laden des Rätsels');
      }
    }
  }, []);

  const parseBulkInput = () => {
    const parts = bulkInput.split(',').map(s => s.trim()).filter(s => s);
    if (parts.length < 2 || parts.length % 2 !== 0) {
      alert('Bitte gib die Wörter und Hinweise im Format ein: WORT1, Hinweis 1, WORT2, Hinweis 2, ...');
      return;
    }

    const newWords = [];
    for (let i = 0; i < parts.length; i += 2) {
      newWords.push({
        word: parts[i].toUpperCase(),
        clue: parts[i + 1]
      });
    }

    setWords(newWords);
    setBulkInput('');
    setShowBulkInput(false);
  };

  const addWord = () => {
    setWords([...words, { word: '', clue: '' }]);
  };

  const removeWord = (index) => {
    setWords(words.filter((_, i) => i !== index));
  };

  const updateWord = (index, field, value) => {
    const newWords = [...words];
    newWords[index][field] = field === 'word' ? value.toUpperCase() : value;
    setWords(newWords);
  };

  const generatePuzzle = () => {
    const validWords = words.filter(w => w.word.length > 1 && w.clue);
    if (validWords.length < 2) {
      alert('Bitte gib mindestens 2 Wörter mit Hinweisen ein!');
      return;
    }

    const grid = createCrossword(validWords);
    if (grid) {
      setPuzzle(grid);
      setMode('solve');
      setUserAnswers({});
      setCheckedAnswers({});
    } else {
      alert('Kreuzworträtsel konnte nicht erstellt werden. Versuche andere Wörter!');
    }
  };

  const rearrangePuzzle = () => {
    if (!puzzle) return;

    const originalWords = puzzle.words.map(w => ({
      word: w.word,
      clue: w.clue
    }));

    const shuffled = [...originalWords].sort(() => Math.random() - 0.5);

    const grid = createCrossword(shuffled);
    if (grid) {
      setPuzzle(grid);
      setUserAnswers({});
      setCheckedAnswers({});
    } else {
      alert('Konnte keine neue Anordnung erstellen. Versuche es nochmal!');
    }
  };

  const createCrossword = (wordList) => {
    const sorted = [...wordList].sort((a, b) => b.word.length - a.word.length);

    const gridSize = 50;
    const grid = Array(gridSize).fill(null).map(() => Array(gridSize).fill(null));
    const placed = [];

    const firstWord = sorted[0];
    const startRow = Math.floor(gridSize / 2);
    const startCol = Math.floor((gridSize - firstWord.word.length) / 2);

    for (let i = 0; i < firstWord.word.length; i++) {
      grid[startRow][startCol + i] = firstWord.word[i];
    }

    placed.push({
      word: firstWord.word,
      clue: firstWord.clue,
      row: startRow,
      col: startCol,
      direction: 'across'
    });

    for (let i = 1; i < sorted.length; i++) {
      const currentWord = sorted[i];
      let bestPlacement = null;
      let maxIntersections = 0;

      for (const placedWord of placed) {
        for (let j = 0; j < currentWord.word.length; j++) {
          for (let k = 0; k < placedWord.word.length; k++) {
            if (currentWord.word[j] === placedWord.word[k]) {
              const newDirection = placedWord.direction === 'across' ? 'down' : 'across';
              const newRow = placedWord.direction === 'across'
                ? placedWord.row - j
                : placedWord.row + k;
              const newCol = placedWord.direction === 'across'
                ? placedWord.col + k
                : placedWord.col - j;

              if (canPlaceWord(grid, currentWord.word, newRow, newCol, newDirection, gridSize)) {
                const intersections = countIntersections(grid, currentWord.word, newRow, newCol, newDirection);
                if (intersections > maxIntersections) {
                  maxIntersections = intersections;
                  bestPlacement = { row: newRow, col: newCol, direction: newDirection };
                }
              }
            }
          }
        }
      }

      if (bestPlacement) {
        placeWord(grid, currentWord.word, bestPlacement.row, bestPlacement.col, bestPlacement.direction);
        placed.push({
          word: currentWord.word,
          clue: currentWord.clue,
          row: bestPlacement.row,
          col: bestPlacement.col,
          direction: bestPlacement.direction
        });
      }
    }

    const trimmed = trimGrid(grid, placed);
    return trimmed;
  };

  const canPlaceWord = (grid, word, row, col, direction, gridSize) => {
    if (row < 0 || col < 0) return false;

    const endRow = direction === 'down' ? row + word.length - 1 : row;
    const endCol = direction === 'across' ? col + word.length - 1 : col;

    if (endRow >= gridSize || endCol >= gridSize) return false;

    for (let i = 0; i < word.length; i++) {
      const r = direction === 'down' ? row + i : row;
      const c = direction === 'across' ? col + i : col;

      if (grid[r][c] !== null && grid[r][c] !== word[i]) {
        return false;
      }

      if (direction === 'across') {
        if (r > 0 && grid[r - 1][c] !== null && grid[r][c] === null) return false;
        if (r < gridSize - 1 && grid[r + 1][c] !== null && grid[r][c] === null) return false;
      } else {
        if (c > 0 && grid[r][c - 1] !== null && grid[r][c] === null) return false;
        if (c < gridSize - 1 && grid[r][c + 1] !== null && grid[r][c] === null) return false;
      }
    }

    if (direction === 'across') {
      if (col > 0 && grid[row][col - 1] !== null) return false;
      if (col + word.length < gridSize && grid[row][col + word.length] !== null) return false;
    } else {
      if (row > 0 && grid[row - 1][col] !== null) return false;
      if (row + word.length < gridSize && grid[row + word.length][col] !== null) return false;
    }

    return true;
  };

  const countIntersections = (grid, word, row, col, direction) => {
    let count = 0;
    for (let i = 0; i < word.length; i++) {
      const r = direction === 'down' ? row + i : row;
      const c = direction === 'across' ? col + i : col;
      if (grid[r][c] === word[i]) count++;
    }
    return count;
  };

  const placeWord = (grid, word, row, col, direction) => {
    for (let i = 0; i < word.length; i++) {
      const r = direction === 'down' ? row + i : row;
      const c = direction === 'across' ? col + i : col;
      grid[r][c] = word[i];
    }
  };

  const trimGrid = (grid, placed) => {
    let minRow = Infinity, maxRow = -Infinity;
    let minCol = Infinity, maxCol = -Infinity;

    placed.forEach(p => {
      minRow = Math.min(minRow, p.row);
      maxRow = Math.max(maxRow, p.direction === 'down' ? p.row + p.word.length - 1 : p.row);
      minCol = Math.min(minCol, p.col);
      maxCol = Math.max(maxCol, p.direction === 'across' ? p.col + p.word.length - 1 : p.col);
    });

    minRow = Math.max(0, minRow - 1);
    minCol = Math.max(0, minCol - 1);
    maxRow = Math.min(grid.length - 1, maxRow + 1);
    maxCol = Math.min(grid[0].length - 1, maxCol + 1);

    const trimmedGrid = [];
    for (let r = minRow; r <= maxRow; r++) {
      const row = [];
      for (let c = minCol; c <= maxCol; c++) {
        row.push(grid[r][c]);
      }
      trimmedGrid.push(row);
    }

    const adjustedWords = placed.map(p => ({
      ...p,
      row: p.row - minRow,
      col: p.col - minCol
    }));

    // Assign numbers based on grid position (top-to-bottom, left-to-right)
    // like a real crossword: each cell that starts at least one word gets a number
    const numberPositions = [];
    adjustedWords.forEach(w => {
      const existing = numberPositions.find(np => np.row === w.row && np.col === w.col);
      if (!existing) {
        numberPositions.push({ row: w.row, col: w.col });
      }
    });

    // Sort positions: top-to-bottom, then left-to-right
    numberPositions.sort((a, b) => a.row !== b.row ? a.row - b.row : a.col - b.col);

    // Assign number to each position
    const positionNumbers = {};
    numberPositions.forEach((pos, idx) => {
      positionNumbers[`${pos.row}-${pos.col}`] = idx + 1;
    });

    // Assign numbers to words based on their start position
    const numberedWords = adjustedWords.map(w => ({
      ...w,
      number: positionNumbers[`${w.row}-${w.col}`]
    }));

    numberedWords.sort((a, b) => a.number - b.number);

    return { grid: trimmedGrid, words: numberedWords };
  };

  const handleCellChange = (wordIndex, letterIndex, rowIdx, colIdx, value) => {
    const key = `${wordIndex}-${letterIndex}`;
    setUserAnswers({ ...userAnswers, [key]: value.toUpperCase() });

    if (value) {
      const wordsAtPosition = puzzle.words.filter(w =>
        (w.direction === 'across' && w.row === rowIdx && colIdx >= w.col && colIdx < w.col + w.word.length) ||
        (w.direction === 'down' && w.col === colIdx && rowIdx >= w.row && rowIdx < w.row + w.word.length)
      );

      const activeWord = wordsAtPosition.find(w => w.direction === activeDirection);

      if (activeWord) {
        const currentLetterIndex = activeDirection === 'across'
          ? colIdx - activeWord.col
          : rowIdx - activeWord.row;
        const nextLetterIndex = currentLetterIndex + 1;

        if (nextLetterIndex < activeWord.word.length) {
          let nextRow, nextCol;

          if (activeDirection === 'across') {
            nextRow = activeWord.row;
            nextCol = activeWord.col + nextLetterIndex;
          } else {
            nextRow = activeWord.row + nextLetterIndex;
            nextCol = activeWord.col;
          }

          const nextCellKey = `${nextRow}-${nextCol}`;
          if (inputRefs.current[nextCellKey]) {
            inputRefs.current[nextCellKey].focus();
            setActiveCell({ row: nextRow, col: nextCol });
          }
        }
      }
    }
  };

  const handleCellFocus = (rowIdx, colIdx) => {
    setActiveCell({ row: rowIdx, col: colIdx });

    const wordsAtPosition = puzzle.words.filter(w =>
      (w.direction === 'across' && w.row === rowIdx && colIdx >= w.col && colIdx < w.col + w.word.length) ||
      (w.direction === 'down' && w.col === colIdx && rowIdx >= w.row && rowIdx < w.row + w.word.length)
    );

    if (wordsAtPosition.length === 1) {
      setActiveDirection(wordsAtPosition[0].direction);
    } else if (wordsAtPosition.length > 1) {
      const hasActiveDirection = wordsAtPosition.some(w => w.direction === activeDirection);
      if (!hasActiveDirection) {
        setActiveDirection(wordsAtPosition[0].direction);
      }
    }
  };

  const handleKeyDown = (e, rowIdx, colIdx) => {
    const currentKey = `${rowIdx}-${colIdx}`;
    let targetKey = null;

    if ((e.ctrlKey || e.metaKey) && e.key === 'Backspace') {
      e.preventDefault();
      clearCurrentWord(rowIdx, colIdx);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();

      const wordsAtPosition = puzzle.words.filter(w =>
        (w.direction === 'across' && w.row === rowIdx && colIdx >= w.col && colIdx < w.col + w.word.length) ||
        (w.direction === 'down' && w.col === colIdx && rowIdx >= w.row && rowIdx < w.row + w.word.length)
      );

      if (wordsAtPosition.length > 1) {
        setActiveDirection(activeDirection === 'across' ? 'down' : 'across');
      }
      return;
    }

    switch(e.key) {
      case 'ArrowRight':
      case 'ArrowLeft':
        e.preventDefault();
        setActiveDirection('across');
        targetKey = e.key === 'ArrowRight'
          ? `${rowIdx}-${colIdx + 1}`
          : `${rowIdx}-${colIdx - 1}`;
        break;
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        setActiveDirection('down');
        targetKey = e.key === 'ArrowDown'
          ? `${rowIdx + 1}-${colIdx}`
          : `${rowIdx - 1}-${colIdx}`;
        break;
      case 'Backspace':
        const currentInput = inputRefs.current[currentKey];
        if (!currentInput?.value) {
          e.preventDefault();
          if (activeDirection === 'across') {
            targetKey = `${rowIdx}-${colIdx - 1}`;
          } else {
            targetKey = `${rowIdx - 1}-${colIdx}`;
          }
        }
        break;
    }

    if (targetKey && inputRefs.current[targetKey]) {
      inputRefs.current[targetKey].focus();
    }
  };

  const checkAnswers = () => {
    let correct = 0;
    let total = 0;
    const newChecked = {};

    puzzle.words.forEach((word, wIdx) => {
      for (let i = 0; i < word.word.length; i++) {
        total++;
        const key = `${wIdx}-${i}`;
        const isCorrect = userAnswers[key] === word.word[i];
        if (isCorrect) {
          correct++;
        }
        newChecked[key] = isCorrect;
      }
    });

    setCheckedAnswers(newChecked);

    setTimeout(() => {
      alert(`${correct} von ${total} Buchstaben richtig! ${correct === total ? 'Perfekt!' : ''}`);
    }, 100);
  };

  const resetCheck = () => {
    setCheckedAnswers({});
  };

  const clearWordByNumber = (wordNumber, direction) => {
    // Find the specific word by number and optionally direction
    let word;
    if (direction) {
      word = puzzle.words.find(w => w.number === wordNumber && w.direction === direction);
    }
    if (!word) {
      word = puzzle.words.find(w => w.number === wordNumber);
    }
    if (!word) return;

    const newAnswers = { ...userAnswers };
    const newChecked = Object.keys(checkedAnswers).length > 0 ? { ...checkedAnswers } : null;

    // For each cell of the word, delete ALL answer keys that reference that cell
    for (let i = 0; i < word.word.length; i++) {
      let cellRow, cellCol;
      if (word.direction === 'across') {
        cellRow = word.row;
        cellCol = word.col + i;
      } else {
        cellRow = word.row + i;
        cellCol = word.col;
      }

      // Find ALL words that pass through this cell and delete their answer keys for this cell
      puzzle.words.forEach((w, wIdx) => {
        let letterIdx = -1;
        if (w.direction === 'across' && w.row === cellRow && cellCol >= w.col && cellCol < w.col + w.word.length) {
          letterIdx = cellCol - w.col;
        } else if (w.direction === 'down' && w.col === cellCol && cellRow >= w.row && cellRow < w.row + w.word.length) {
          letterIdx = cellRow - w.row;
        }

        if (letterIdx >= 0) {
          const answerKey = `${wIdx}-${letterIdx}`;
          delete newAnswers[answerKey];
          if (newChecked) {
            delete newChecked[answerKey];
          }
        }
      });
    }

    setUserAnswers(newAnswers);
    if (newChecked) {
      setCheckedAnswers(newChecked);
    }

    // Focus on first cell of the word
    const firstCellKey = `${word.row}-${word.col}`;
    if (inputRefs.current[firstCellKey]) {
      inputRefs.current[firstCellKey].focus();
      setActiveDirection(word.direction);
      setActiveCell({ row: word.row, col: word.col });
    }
  };

  const clearCurrentWord = (rowIdx, colIdx) => {
    const wordsAtPosition = puzzle.words.filter(w =>
      (w.direction === 'across' && w.row === rowIdx && colIdx >= w.col && colIdx < w.col + w.word.length) ||
      (w.direction === 'down' && w.col === colIdx && rowIdx >= w.row && rowIdx < w.row + w.word.length)
    );

    const activeWord = wordsAtPosition.find(w => w.direction === activeDirection);

    if (activeWord) {
      clearWordByNumber(activeWord.number);
    }
  };

  const generateShareLink = () => {
    const encoded = btoa(JSON.stringify(puzzle));
    const url = `${window.location.origin}${window.location.pathname}?puzzle=${encoded}`;
    setShareLink(url);
    navigator.clipboard.writeText(url);
    alert('Link wurde in die Zwischenablage kopiert!');
  };

  const exportAsPNG = async () => {
    if (!puzzleRef.current) return;

    try {
      const html2canvas = (await import('html2canvas')).default;

      const printDiv = document.createElement('div');
      printDiv.style.cssText = 'position: absolute; left: -9999px; background: white; padding: 40px;';
      printDiv.innerHTML = createPrintLayout();
      document.body.appendChild(printDiv);

      const canvas = await html2canvas(printDiv, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false
      });

      document.body.removeChild(printDiv);

      const link = document.createElement('a');
      link.download = 'kreuzwortraetsel.png';
      link.href = canvas.toDataURL();
      link.click();
    } catch (error) {
      console.error('Export error:', error);
      alert('Fehler beim Exportieren. Stelle sicher, dass html2canvas installiert ist.');
    }
  };

  const exportAsPDF = async () => {
    if (!puzzleRef.current) return;

    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      const printDiv = document.createElement('div');
      printDiv.style.cssText = 'position: absolute; left: -9999px; background: white; padding: 40px; width: 1200px;';
      printDiv.innerHTML = createPrintLayout();
      document.body.appendChild(printDiv);

      const canvas = await html2canvas(printDiv, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false
      });

      document.body.removeChild(printDiv);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 10;

      pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);
      pdf.save('kreuzwortraetsel.pdf');
    } catch (error) {
      console.error('Export error:', error);
      alert('Fehler beim Exportieren. Stelle sicher, dass html2canvas und jspdf installiert sind.');
    }
  };

  const createPrintLayout = () => {
    const gridSize = puzzle.grid.length > 15 ? 25 : 35;
    const acrossWords = puzzle.words.filter(w => w.direction === 'across');
    const downWords = puzzle.words.filter(w => w.direction === 'down');

    return `
      <div style="font-family: Arial, sans-serif; max-width: 1200px;">
        <h1 style="text-align: center; margin-bottom: 30px; font-size: 28px;">Kreuzwortr&auml;tsel</h1>

        <div style="display: flex; gap: 40px; align-items: flex-start;">
          <!-- Grid -->
          <div style="flex-shrink: 0;">
            ${puzzle.grid.map((row, rowIdx) => `
              <div style="display: flex;">
                ${row.map((cell, colIdx) => {
                  const wordStart = puzzle.words.find(w => w.row === rowIdx && w.col === colIdx);
                  return `
                    <div style="
                      width: ${gridSize}px;
                      height: ${gridSize}px;
                      border: 1px solid #333;
                      position: relative;
                      background: ${cell === null ? '#000' : '#fff'};
                    ">
                      ${wordStart ? `<span style="position: absolute; top: 1px; left: 2px; font-size: 8px; font-weight: bold;">${wordStart.number}</span>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            `).join('')}
          </div>

          <!-- Clues -->
          <div style="flex: 1; font-size: 12px; line-height: 1.6;">
            ${acrossWords.length > 0 ? `
              <div style="margin-bottom: 20px;">
                <h2 style="font-size: 16px; font-weight: bold; margin-bottom: 10px;">Waagerecht</h2>
                ${acrossWords.map(word =>
                  `<div style="margin-bottom: 6px;"><strong>${word.number}.</strong> ${word.clue}</div>`
                ).join('')}
              </div>
            ` : ''}

            ${downWords.length > 0 ? `
              <div>
                <h2 style="font-size: 16px; font-weight: bold; margin-bottom: 10px;">Senkrecht</h2>
                ${downWords.map(word =>
                  `<div style="margin-bottom: 6px;"><strong>${word.number}.</strong> ${word.clue}</div>`
                ).join('')}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  };

  const resetToCreate = () => {
    setMode('create');
    setPuzzle(null);
    setUserAnswers({});
    setShareLink('');
    window.history.pushState({}, '', window.location.pathname);
  };

  if (mode === 'solve' && puzzle) {
    const acrossWords = puzzle.words.filter(w => w.direction === 'across');
    const downWords = puzzle.words.filter(w => w.direction === 'down');

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-lg shadow-xl p-8" ref={puzzleRef}>
            <div className="flex justify-between items-center mb-8">
              <h1 className="text-3xl font-bold text-gray-800">Kreuzwortr&auml;tsel</h1>
              <div className="flex gap-2 flex-wrap">
                {Object.keys(checkedAnswers).length > 0 && (
                  <button
                    onClick={resetCheck}
                    className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded-lg"
                  >
                    Markierung zur&uuml;cksetzen
                  </button>
                )}
                <button
                  onClick={() => activeCell && clearCurrentWord(activeCell.row, activeCell.col)}
                  className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                  title="Ctrl+Backspace"
                >
                  <Eraser className="w-4 h-4" />
                  Wort l&ouml;schen
                </button>
                <button
                  onClick={checkAnswers}
                  className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Pr&uuml;fen
                </button>
                <button
                  onClick={rearrangePuzzle}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <Shuffle className="w-4 h-4" />
                  Neu anordnen
                </button>
                <button
                  onClick={exportAsPNG}
                  className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <ImageIcon className="w-4 h-4" />
                  Als Bild
                </button>
                <button
                  onClick={exportAsPDF}
                  className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Als PDF
                </button>
                <button
                  onClick={generateShareLink}
                  className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  Teilen
                </button>
                <button
                  onClick={resetToCreate}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg"
                >
                  Neues R&auml;tsel
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Crossword Grid */}
              <div className="overflow-auto">
                <div className="inline-block">
                  {puzzle.grid.map((row, rowIdx) => (
                    <div key={rowIdx} className="flex">
                      {row.map((cell, colIdx) => {
                        const wordStart = puzzle.words.find(
                          w => w.row === rowIdx && w.col === colIdx
                        );

                        let wordIndex = -1;
                        if (wordStart) {
                          wordIndex = puzzle.words.findIndex(w => w === wordStart);
                        } else {
                          wordIndex = puzzle.words.findIndex(
                            w => (w.direction === 'across' && w.row === rowIdx && colIdx >= w.col && colIdx < w.col + w.word.length) ||
                                 (w.direction === 'down' && w.col === colIdx && rowIdx >= w.row && rowIdx < w.row + w.word.length)
                          );
                        }

                        let letterIndex = -1;
                        if (wordIndex >= 0) {
                          const word = puzzle.words[wordIndex];
                          if (word.direction === 'across') {
                            letterIndex = colIdx - word.col;
                          } else {
                            letterIndex = rowIdx - word.row;
                          }
                        }

                        const key = `${wordIndex}-${letterIndex}`;
                        const cellKey = `${rowIdx}-${colIdx}`;

                        return (
                          <div
                            key={colIdx}
                            className={`w-10 h-10 border border-gray-300 relative ${
                              cell === null ? 'bg-gray-800' : 'bg-white'
                            }`}
                          >
                            {wordStart && (
                              <span className="absolute top-0 left-1 text-xs font-bold text-blue-600">
                                {wordStart.number}
                              </span>
                            )}
                            {cell !== null && (
                              <input
                                ref={el => inputRefs.current[cellKey] = el}
                                type="text"
                                maxLength={1}
                                value={userAnswers[key] || ''}
                                onChange={(e) => handleCellChange(wordIndex, letterIndex, rowIdx, colIdx, e.target.value)}
                                onFocus={() => handleCellFocus(rowIdx, colIdx)}
                                onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                                className={`w-full h-full text-center font-bold text-lg uppercase border-none outline-none focus:ring-2 focus:ring-blue-400 ${
                                  checkedAnswers[key] === true
                                    ? 'bg-green-100 text-green-800'
                                    : checkedAnswers[key] === false
                                    ? 'bg-red-100 text-red-800'
                                    : 'focus:bg-blue-50'
                                }`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-xs text-gray-500 space-y-0.5">
                  <div><strong>Ctrl/Cmd + Backspace</strong>: Ganzes Wort l&ouml;schen</div>
                  <div><strong>Tab</strong>: Richtung wechseln (Waagerecht/Senkrecht)</div>
                </div>
              </div>

              {/* Clues */}
              <div>
                {acrossWords.length > 0 && (
                  <div className="mb-6">
                    <h2 className="text-xl font-bold text-gray-700 mb-3">Waagerecht</h2>
                    <div className="space-y-1">
                      {acrossWords.map(word => (
                        <div key={`across-${word.number}`} className="flex items-center gap-2 group">
                          <div className="flex-1 text-gray-700">
                            <span className="font-bold">{word.number}.</span> {word.clue}
                          </div>
                          <button
                            onClick={() => clearWordByNumber(word.number, 'across')}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"
                            title={`Eingabe f\u00fcr ${word.number} l\u00f6schen`}
                          >
                            <Eraser className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {downWords.length > 0 && (
                  <div>
                    <h2 className="text-xl font-bold text-gray-700 mb-3">Senkrecht</h2>
                    <div className="space-y-1">
                      {downWords.map(word => (
                        <div key={`down-${word.number}`} className="flex items-center gap-2 group">
                          <div className="flex-1 text-gray-700">
                            <span className="font-bold">{word.number}.</span> {word.clue}
                          </div>
                          <button
                            onClick={() => clearWordByNumber(word.number, 'down')}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"
                            title={`Eingabe f\u00fcr ${word.number} l\u00f6schen`}
                          >
                            <Eraser className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-xl p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2 flex items-center gap-2">
            <Grid className="w-8 h-8 text-purple-600" />
            Kreuzwortr&auml;tsel-Generator
          </h1>
          <p className="text-gray-600 mb-8">Erstelle dein eigenes Kreuzwortr&auml;tsel zum Teilen!</p>

          {/* Bulk Input Section */}
          <div className="mb-6">
            <button
              onClick={() => setShowBulkInput(!showBulkInput)}
              className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg mb-3 flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {showBulkInput ? 'Einzeleingabe' : 'Mehrere W\u00f6rter auf einmal'}
            </button>

            {showBulkInput && (
              <div className="bg-indigo-50 p-4 rounded-lg mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  W&ouml;rter und Hinweise (komma-getrennt):
                </label>
                <textarea
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder="KATZE, Haustier mit vier Pfoten, HUND, Bester Freund des Menschen, VOGEL, Kann fliegen"
                  className="w-full h-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-600 mt-2 mb-3">
                  Format: WORT1, Hinweis 1, WORT2, Hinweis 2, WORT3, Hinweis 3, ...
                </p>
                <button
                  onClick={parseBulkInput}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-semibold"
                >
                  W&ouml;rter &uuml;bernehmen
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4 mb-6">
            {words.map((word, index) => (
              <div key={index} className="flex gap-2 items-start">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Wort (z.B. KATZE)"
                    value={word.word}
                    onChange={(e) => updateWord(index, 'word', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent uppercase"
                  />
                </div>
                <div className="flex-[2]">
                  <input
                    type="text"
                    placeholder="Hinweis (z.B. Haustier mit vier Pfoten)"
                    value={word.clue}
                    onChange={(e) => updateWord(index, 'clue', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
                {words.length > 1 && (
                  <button
                    onClick={() => removeWord(index)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={addWord}
              className="bg-purple-500 hover:bg-purple-600 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-semibold"
            >
              <Plus className="w-5 h-5" />
              Wort hinzuf&uuml;gen
            </button>
            <button
              onClick={generatePuzzle}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white px-8 py-3 rounded-lg font-semibold flex items-center gap-2"
            >
              <Grid className="w-5 h-5" />
              Kreuzwortr&auml;tsel erstellen
            </button>
          </div>

          <div className="mt-8 p-4 bg-blue-50 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Tipps:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>Nutze "Mehrere W&ouml;rter auf einmal" f&uuml;r schnelle Eingabe</li>
              <li>W&ouml;rter sollten mindestens 2 Buchstaben lang sein</li>
              <li><strong>Beim L&ouml;sen:</strong> Einfach tippen - bleibt automatisch in der aktiven Richtung</li>
              <li><strong>Tab-Taste</strong>: Wechselt zwischen Waagerecht und Senkrecht</li>
              <li><strong>Pfeiltasten</strong>: Bewegen den Cursor und wechseln automatisch die Richtung</li>
              <li><strong>Ctrl/Cmd + Backspace</strong>: L&ouml;scht das gesamte aktuelle Wort</li>
              <li><strong>Radierer-Icon</strong> neben den Hinweisen: L&ouml;scht einzelne W&ouml;rter gezielt</li>
              <li>Exportiere als PDF oder Bild f&uuml;r Word/Druck</li>
            </ul>
          </div>

          {/* AI Prompt Template */}
          <div className="mt-6">
            <button
              onClick={() => setShowPrompt(!showPrompt)}
              className="bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white px-4 py-2 rounded-lg mb-3 flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {showPrompt ? 'KI-Prompt ausblenden' : 'KI-Prompt anzeigen'}
            </button>

            {showPrompt && (
              <div className="bg-gradient-to-br from-purple-50 to-blue-50 p-4 rounded-lg border-2 border-purple-200">
                <h3 className="font-bold text-purple-900 mb-2">Prompt f&uuml;r ChatGPT/Claude:</h3>
                <p className="text-sm text-gray-700 mb-3">
                  Kopiere diesen Text und f&uuml;ge ihn in ChatGPT oder Claude ein, um automatisch W&ouml;rter und Hinweise zu generieren:
                </p>
                <div className="bg-white p-4 rounded border border-purple-200 font-mono text-sm mb-3 max-h-64 overflow-y-auto">
                  <pre className="whitespace-pre-wrap text-gray-800">
{`Erstelle mir 10-15 W\u00f6rter mit Hinweisen f\u00fcr ein Kreuzwortr\u00e4tsel zum Thema: [DEIN THEMA]

Format: WORT1, Hinweis 1, WORT2, Hinweis 2, WORT3, Hinweis 3, ...

Regeln:
- W\u00f6rter sollten zwischen 3-12 Buchstaben lang sein
- Hinweise sollten klar aber nicht zu einfach sein
- Verwende nur Grossbuchstaben f\u00fcr die W\u00f6rter
- Keine Umlaute (\u00e4\u2192AE, \u00f6\u2192OE, \u00fc\u2192UE, \u00df\u2192SS)
- Achte darauf, dass W\u00f6rter gemeinsame Buchstaben haben k\u00f6nnen

Beispiel:
KATZE, Haustier mit vier Pfoten, HUND, Bester Freund des Menschen, VOGEL, Kann fliegen, FISCH, Lebt im Wasser, HAMSTER, Kleines Nagetier als Haustier

Thema: [DEIN THEMA HIER EINF\u00dcGEN]`}
                  </pre>
                </div>
                <button
                  onClick={() => {
                    const promptText = `Erstelle mir 10-15 W\u00f6rter mit Hinweisen f\u00fcr ein Kreuzwortr\u00e4tsel zum Thema: [DEIN THEMA]

Format: WORT1, Hinweis 1, WORT2, Hinweis 2, WORT3, Hinweis 3, ...

Regeln:
- W\u00f6rter sollten zwischen 3-12 Buchstaben lang sein
- Hinweise sollten klar aber nicht zu einfach sein
- Verwende nur Grossbuchstaben f\u00fcr die W\u00f6rter
- Keine Umlaute (\u00e4\u2192AE, \u00f6\u2192OE, \u00fc\u2192UE, \u00df\u2192SS)
- Achte darauf, dass W\u00f6rter gemeinsame Buchstaben haben k\u00f6nnen

Beispiel:
KATZE, Haustier mit vier Pfoten, HUND, Bester Freund des Menschen, VOGEL, Kann fliegen, FISCH, Lebt im Wasser, HAMSTER, Kleines Nagetier als Haustier

Thema: [DEIN THEMA HIER EINF\u00dcGEN]`;
                    navigator.clipboard.writeText(promptText);
                    alert('Prompt in die Zwischenablage kopiert!');
                  }}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg font-semibold"
                >
                  Prompt kopieren
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
